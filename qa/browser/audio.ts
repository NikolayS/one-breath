import { AudioSea } from '../../src/sound.ts'
import { Dive } from '../../src/engine.ts'
import { sites } from '../../src/world.ts'

const button = document.querySelector('button')
const log = document.querySelector('pre')
button.onclick = async () => {
  button.disabled = true
  log.textContent = ''
  const mixer = new AudioSea({ heartbeat: false })
  const context = mixer.c
  try {
    // Measure only this game's master bus. Keep the test silent.
    mixer.master.disconnect()
    const scope = context.createAnalyser()
    const sink = context.createGain()
    sink.gain.value = 0
    mixer.master.connect(scope).connect(sink).connect(context.destination)
    const data = new Float32Array(scope.fftSize)
    async function peak(seconds) {
      let level = 0
      const until = context.currentTime + seconds
      const limit = performance.now() + 4000
      while (context.currentTime < until) {
        if (performance.now() > limit) throw Error('Audio clock stopped')
        await new Promise(requestAnimationFrame)
        scope.getFloatTimeDomainData(data)
        for (const sample of data) level = Math.max(level, Math.abs(sample))
      }
      return level
    }
    function check(name, value, passes) {
      log.textContent += name + ' · peak ' + value.toFixed(5) + '\n'
      if (!passes(value)) throw Error(name)
    }
    mixer.wake()
    await peak(0.35)
    check('Water', await peak(0.3), p => p > 0.001)
    // Isolate one-shots even when update() adjusts the ambient level.
    mixer.body.disconnect()
    await peak(0.1)
    mixer.cue('top')
    check('Start tone', await peak(0.3), p => p > 0.012)
    await peak(0.5)
    mixer.inhale()
    check('Inhale', await peak(0.8), p => p > 0.001)
    mixer.mute()
    await peak(0.6)
    mixer.cue('white')
    check('Muted', await peak(0.2), p => p < 0.0001)
    mixer.wake()
    await peak(0.8)
    if (!mixer.voice) throw Error('Voice did not load')
    mixer.confirm()
    check('Surface voice', await peak(1.2), p => p > 0.01)
    const silent = p => p < 0.0001
    const audible = p => p > 0.005
    const dive = new Dive({ site: sites[1], code: 'CWT', target: 90 })
    Object.assign(dive, { phase: 'up', d: 90, t: 115, cycle: 2,
      drive: 0, heartBeat: 1, heartPhase: 0, haze: 0.9, deepStrain: 1 })
    mixer.update(dive, 10, 115, true)
    async function pulse(name, test) {
      dive.heartBeat++
      mixer.update(dive, 10)
      check(name, await peak(0.55), test)
    }
    await pulse('Heartbeat off after master mute and unmute', silent)
    mixer.cue('glide1')
    check('Music with heartbeat off', await peak(0.65), audible)
    mixer.setChannel('heartbeat', true)
    await peak(0.12)
    await pulse('Heartbeat on', audible)
    mixer.setChannel('heartbeat', false)
    mixer.setChannel('effects', false)
    mixer.setChannel('music', false)
    mixer.setChannel('voice', false)
    await peak(0.15)
    mixer.cue('top')
    mixer.cue('glide1')
    mixer.confirm()
    await pulse('Individual switches off', silent)
    dive.d = 89
    mixer.update(dive, 10)
    check('Separate ascent alarm', await peak(0.5), audible)
    mixer.setChannel('heartbeat', true)
    await peak(0.15)
    await pulse('Heartbeat alone', audible)
    mixer.setChannel('heartbeat', false)
    for (const [channel, play, seconds] of [
      ['voice', () => mixer.confirm(), 1.2],
      ['music', () => mixer.cue('white'), 1.5],
      ['effects', () => mixer.cue('top'), 0.8],
    ] as const) {
      mixer.setChannel(channel, true)
      await peak(0.12)
      play()
      check('Isolated ' + channel, await peak(seconds), audible)
      mixer.setChannel(channel, false)
    }
    // Exploration has no avatar pulse counter and uses the audio clock.
    delete dive.heartPhase
    mixer.pulse = 0
    await peak(0.12)
    await pulse('Exploration heartbeat off', silent)
    mixer.pulse = 0
    mixer.setChannel('heartbeat', true)
    await peak(0.12)
    await pulse('Exploration heartbeat on', audible)
    log.textContent += 'PASS'
  } catch (error) {
    log.textContent += 'FAIL · ' + error.message
  } finally {
    mixer.mute()
    await context.close()
    button.disabled = false
  }
}

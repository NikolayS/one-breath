// Bake input for qa/build-diver.py. Emit a flat, full reach in metres.
import { Group, MeshBasicMaterial } from '../docs/assets/three.module.min.js'
import { Athlete } from '../docs/diver.js'
import { skin } from './skin.mjs'
const mat = new MeshBasicMaterial()
const actor = new Athlete(new Group(), { mat: () => mat })
actor.animate({ style: 'mono', pool: true })
process.stdout.write(Buffer.from(skin(actor.suit).buffer))

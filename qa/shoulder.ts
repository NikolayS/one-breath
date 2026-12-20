// Bake input for qa/build-diver.py. Emit a flat, full reach in metres.
import { Group, MeshBasicMaterial } from 'three'
import { Athlete } from '../src/diver.ts'
import { skin } from './skin.ts'
const mat = new MeshBasicMaterial()
const actor = new Athlete(new Group(), { mat: () => mat })
actor.animate({ style: 'mono', pool: true })
process.stdout.write(Buffer.from(skin(actor.suit).buffer))

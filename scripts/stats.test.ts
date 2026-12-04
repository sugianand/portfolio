import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projects, stats } from '../src/data.ts'

// The About stats repeat project results, so each must say what its case study says:
// a stat naming a project has to appear, with its unit, in that project's own data.
test('every project stat matches its case study', () => {
  for (const s of stats) {
    const project = projects.find((p) => s.label.includes(p.title) || s.label.includes(p.title.replace(/^Movie in /, '')))
    if (!project) continue
    const text = JSON.stringify(project)
    assert.ok(text.includes(`${s.value}${s.suffix}`), `${s.label}: "${s.value}${s.suffix}" is not in the ${project.title} case study`)
  }
})

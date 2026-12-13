import fs from 'node:fs'
import { suite } from './suite.mjs'

const [id, variant] = process.argv.slice(2)
const task = suite.find((t) => t.id === id)
const sample = task?.samples[Number(variant)]
if (!sample) throw Error('此题没有该参考实现')
console.log('运行离线参考实现 · 不调用模型')
const prompt = fs.readFileSync('PROMPT.md', 'utf8')
if (prompt !== task.prompt) throw Error('任务说明与参考版本不符')
const body = fs.readFileSync(new URL('./reference/' + sample[0], import.meta.url))
console.log('读取参考作品', sample[1])
fs.writeFileSync(task.file, body, { flag: 'wx' })
console.log('已生成', task.file, body.length, 'bytes')

import { getDb } from '../news/db'

export function purgeOfftopic(apply: boolean, includeSaved: boolean) {
  const db = getDb()
  const legacy = "category <> 'investing' AND relevance_score IS NULL"
  const eligible = includeSaved ? legacy : `${legacy} AND status <> 'saved'`
  return db.transaction(() => {
    const count = (where: string) =>
      db.prepare<[], number>(`SELECT COUNT(*) FROM articles WHERE ${where}`).pluck().get() ?? 0
    const savedKept = includeSaved ? 0 : count(`${legacy} AND status = 'saved'`)
    const matched = count(eligible)
    const deleted = apply ? db.prepare(`DELETE FROM articles WHERE ${eligible}`).run().changes : 0
    return { matched, deleted, savedKept }
  }).immediate()
}

if (require.main === module) {
  const apply = process.argv.includes('--apply')
  const counts = purgeOfftopic(apply, process.argv.includes('--include-saved'))
  console.log(apply ? 'Cleanup applied' : 'Dry run', counts)
}

export function toRows(person, managers = []) {
  const { name, salary, reports = [] } = person;
  const under = [...managers, name];
  return [{ name, salary, managers }, ...reports.flatMap((report) => toRows(report, under))];
}

export function teamCost(boss, name) {
  return toRows(boss)
    .filter((row) => row.name === name || row.managers.includes(name))
    .reduce((sum, row) => sum + row.salary, 0);
}

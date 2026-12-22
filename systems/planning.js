function validateOfficePlan(peopleBySlot, jobsBySlot, jobs) {
  const personSlot = (id) => peopleBySlot.indexOf(id);
  const jobSlot = (id) => jobsBySlot.indexOf(id);
  if (
    peopleBySlot.includes(null) ||
    jobsBySlot.includes(null) ||
    new Set(peopleBySlot).size !== 5 ||
    new Set(jobsBySlot).size !== 5
  )
    return "incomplete";
  if (jobs.some((job) => jobSlot(job.id) > job.due)) return "deadline";
  if (personSlot("K") > 1) return "availability";
  if (
    jobsBySlot[personSlot("S")] !== "L" ||
    ["I", "L"].includes(jobsBySlot[personSlot("D")]) ||
    ["R", "G"].includes(jobsBySlot[personSlot("B")])
  )
    return "skills";
  if (
    personSlot("S") !== jobSlot("R") + 1 ||
    personSlot("P") >= jobSlot("L") ||
    personSlot("B") <= jobSlot("I") ||
    personSlot("K") >= jobSlot("M")
  )
    return "dependency";
  return "ok";
}

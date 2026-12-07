"use strict";

const roster = document.getElementById("roster");
const matchesContainer = document.getElementById("matches");
const message = document.getElementById("message");
const standingsPanel = document.getElementById("standings-panel");
const leaderboards = document.getElementById("leaderboards");
const addTeamButton = document.getElementById("add-team");
let matchCount = 0;

function showMessage(text, kind) {
  message.textContent = text;
  message.className = "message " + kind;
  message.hidden = false;
}

function clearMessage() {
  message.hidden = true;
  message.textContent = "";
  message.className = "message";
}

function addTeamRow(slotValue = null) {
  if (roster.querySelectorAll("tr").length >= 12) {
    showMessage("The placement table supports up to 12 team slots.", "error");
    return;
  }
  if (slotValue === null) {
    const assigned = new Set([...roster.querySelectorAll(".roster-slot")].map(input => Number(input.value)));
    slotValue = Array.from({ length: 12 }, (_, index) => index + 1).find(slot => !assigned.has(slot)) || "";
  }

  const row = document.createElement("tr");
  const slotCell = document.createElement("td");
  const slot = document.createElement("input");
  slot.type = "number";
  slot.min = "1";
  slot.max = "12";
  slot.step = "1";
  slot.value = slotValue;
  slot.placeholder = "1–12";
  slot.className = "roster-slot";
  slot.setAttribute("aria-label", "Official slot number");
  slotCell.append(slot);

  const nameCell = document.createElement("td");
  const name = document.createElement("input");
  name.type = "text";
  name.maxLength = 40;
  name.placeholder = "Team name";
  name.className = "roster-team";
  name.setAttribute("aria-label", "Team name");
  name.addEventListener("keydown", event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const rows = [...roster.querySelectorAll("tr")];
    const next = rows[rows.indexOf(row) + 1];
    if (next) next.querySelector(".roster-team").focus();
    else if (rows.length < 12) {
      addTeamRow();
      roster.lastElementChild.querySelector(".roster-team").focus();
    }
  });
  nameCell.append(name);

  const actionCell = document.createElement("td");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "button button-small button-danger";
  remove.textContent = "Remove";
  remove.setAttribute("aria-label", "Remove team slot");
  remove.addEventListener("click", () => row.remove());
  actionCell.append(remove);
  row.append(slotCell, nameCell, actionCell);
  roster.append(row);
}

function getTeams() {
  const rows = [...roster.querySelectorAll("tr")];
  if (!rows.length) throw new Error("Add at least one team slot.");
  const teams = rows.map(row => {
    const rawSlot = row.querySelector(".roster-slot").value.trim();
    const name = row.querySelector(".roster-team").value.trim();
    if (!rawSlot || !name) throw new Error("Enter both a slot number and team name for every row.");
    const slot = Number(rawSlot);
    if (!Number.isInteger(slot) || slot < 1 || slot > 12) {
      throw new Error("Slot numbers must be whole numbers from 1 to 12.");
    }
    return { slot, name };
  }).sort((a, b) => a.slot - b.slot);
  if (new Set(teams.map(team => team.slot)).size !== teams.length) {
    throw new Error("Each official slot number can only be used once.");
  }
  if (new Set(teams.map(team => team.name.toLocaleLowerCase())).size !== teams.length) {
    throw new Error("Team names must be unique.");
  }
  return teams;
}

function setRosterLocked(locked) {
  roster.querySelectorAll("input, button").forEach(field => { field.disabled = locked; });
  addTeamButton.disabled = locked;
}

function addMatch() {
  let teams;
  try {
    teams = getTeams();
  } catch (error) {
    showMessage(error.message, "error");
    return;
  }

  clearMessage();
  matchCount += 1;
  setRosterLocked(true);
  const card = document.createElement("section");
  card.className = "game";
  card.dataset.match = String(matchCount);
  const heading = document.createElement("div");
  heading.className = "game-heading";
  const title = document.createElement("h3");
  title.className = "game-title";
  title.textContent = "Match " + matchCount;
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "button button-small button-danger";
  remove.textContent = "Remove match";
  remove.addEventListener("click", () => {
    card.remove();
    if (!matchesContainer.querySelector(".game")) setRosterLocked(false);
    renumberMatches();
    standingsPanel.hidden = true;
  });
  heading.append(title, remove);

  const wrap = document.createElement("div");
  wrap.className = "table-scroll";
  const table = document.createElement("table");
  table.className = "entry-table";
  table.innerHTML = "<thead><tr><th scope=\"col\">Slot</th><th scope=\"col\">Team</th><th scope=\"col\">Placement</th><th scope=\"col\">Kills</th></tr></thead>";
  const body = document.createElement("tbody");
  teams.forEach(team => {
    const row = document.createElement("tr");
    const slotCell = document.createElement("td");
    slotCell.textContent = String(team.slot);
    const nameCell = document.createElement("td");
    nameCell.className = "team-name";
    nameCell.textContent = team.name;

    const placementCell = document.createElement("td");
    const placement = document.createElement("input");
    placement.type = "number";
    placement.min = "1";
    placement.max = String(teams.length);
    placement.step = "1";
    placement.placeholder = "—";
    placement.className = "placement";
    placement.setAttribute("aria-label", team.name + " placement");
    placement.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        row.querySelector(".kills").focus();
      }
    });
    placementCell.append(placement);

    const killsCell = document.createElement("td");
    const kills = document.createElement("input");
    kills.type = "text";
    kills.inputMode = "numeric";
    kills.value = "0";
    kills.className = "kills";
    kills.setAttribute("aria-label", team.name + " kills");
    kills.addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      try {
        kills.value = String(parseKills(kills.value, team.name));
        clearMessage();
      } catch (error) {
        showMessage(error.message, "error");
      }
    });
    killsCell.append(kills);
    row.append(slotCell, nameCell, placementCell, killsCell);
    body.append(row);
  });
  table.append(body);
  wrap.append(table);
  card.append(heading, wrap);
  matchesContainer.append(card);
  standingsPanel.hidden = true;
  card.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function parseKills(value, teamName) {
  const input = value.trim();
  if (!/^\d+(?:\s*\+\s*\d+)*$/.test(input)) {
    throw new Error(teamName + ": enter kills as whole numbers, for example 1+2+6.");
  }
  const kills = input.split("+").reduce((total, part) => total + Number(part.trim()), 0);
  if (!Number.isSafeInteger(kills)) throw new Error(teamName + ": kill total is too large.");
  return kills;
}

function renumberMatches() {
  const cards = [...matchesContainer.querySelectorAll(".game")];
  matchCount = cards.length;
  cards.forEach((card, index) => {
    card.dataset.match = String(index + 1);
    card.querySelector(".game-title").textContent = "Match " + (index + 1);
  });
}

function getPayload() {
  const teams = getTeams();
  const cards = [...matchesContainer.querySelectorAll(".game")];
  if (!cards.length) throw new Error("Add at least one match before calculating.");
  const matches = cards.map(card => ({
    results: [...card.querySelectorAll("tbody tr")].map(row => {
      const placement = row.querySelector(".placement").value.trim();
      const kills = parseKills(row.querySelector(".kills").value, row.querySelector(".team-name").textContent);
      return {
        team: row.querySelector(".team-name").textContent,
        slot: Number(row.cells[0].textContent),
        placement: placement || null,
        kills
      };
    })
  }));
  matches.forEach((match, index) => {
    const teamCount = match.results.filter(result => result.placement !== null).length;
    match.results.forEach(result => {
      if (result.placement !== null && Number(result.placement) > teamCount) {
        throw new Error(
          "Match " + (index + 1) + " has " + teamCount
            + " teams with placements; placement numbers must be from 1 to " + teamCount + "."
        );
      }
    });
  });
  return { teams, matches };
}

function championRushStatus(row) {
  if (row.is_champion) return "Winner";
  return row.champion_rush_eligible ? "Eligible" : "Not eligible";
}

function fitCanvasText(context, value, maxWidth) {
  let text = String(value ?? "");
  if (context.measureText(text).width <= maxWidth) return text;
  while (text && context.measureText(text + "…").width > maxWidth) text = text.slice(0, -1);
  return text + "…";
}

function getMatchKills(matchRows, teamName) {
  return matchRows.map(match => {
    const result = match.find(matchResult => matchResult.team === teamName);
    return result ? result.kills : 0;
  });
}

async function createLeaderboardImage(title, rows, matchRows = []) {
  const isOverall = !title.startsWith("Match ");
  const placements = isOverall
    ? Array.from({ length: rows[0].match_placements.length }, (_, index) => "Match " + (index + 1))
    : ["Placement"];
  const headers = ["Rank", "Slot", "Team", ...placements, "Booyahs", "Place pts", "Kills", "Total", "Champion Rush", "Tie-break"];
  const values = rows.map(row => [
    row.rank,
    row.slot,
    row.team,
    ...(isOverall ? getMatchKills(matchRows, row.team) : [row.match_placements[0]]).map(value => value === null ? "—" : value),
    row.booyahs,
    row.placement_points,
    row.kills,
    row.total_points,
    championRushStatus(row),
    row.tie_breaker
  ]);
  const widths = [64, 64, 180, ...placements.map(() => 84), 78, 88, 72, 82, 136, 190];
  const padding = 28;
  const titleHeight = 94;
  const headerHeight = 42;
  const rowHeight = 48;
  const width = padding * 2 + widths.reduce((sum, item) => sum + item, 0);
  const height = titleHeight + headerHeight + rowHeight * rows.length + padding;
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create an image for this leaderboard.");
  context.scale(scale, scale);
  context.fillStyle = "#f4f3ee";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#262820";
  context.font = "700 23px Segoe UI, Arial, sans-serif";
  context.fillText(title, padding, 38);
  const champion = rows.find(row => row.is_champion);
  context.fillStyle = "#6d7068";
  context.font = "14px Segoe UI, Arial, sans-serif";
  context.fillText(rows.length + " teams · total = placement points + kills" + (champion ? " · Champion Rush winner: " + champion.team : ""), padding, 65);

  headers.forEach((header, index) => {
    const x = padding + widths.slice(0, index).reduce((sum, item) => sum + item, 0);
    context.fillStyle = "#e9e8e1";
    context.fillRect(x, titleHeight, widths[index], headerHeight);
    context.fillStyle = "#6d7068";
    context.font = "600 12px Segoe UI, Arial, sans-serif";
    context.textBaseline = "middle";
    context.fillText(fitCanvasText(context, header, widths[index] - 16), x + 8, titleHeight + headerHeight / 2);
  });
  values.forEach((row, rowIndex) => {
    const y = titleHeight + headerHeight + rowIndex * rowHeight;
    row.forEach((value, columnIndex) => {
      const x = padding + widths.slice(0, columnIndex).reduce((sum, item) => sum + item, 0);
      context.fillStyle = rowIndex % 2 === 0 ? "#fffefa" : "#f4f3ee";
      context.fillRect(x, y, widths[columnIndex], rowHeight);
      context.fillStyle = columnIndex === 0 ? "#477354" : "#262820";
      context.font = columnIndex === 0 ? "700 14px Segoe UI, Arial, sans-serif" : "14px Segoe UI, Arial, sans-serif";
      context.textBaseline = "middle";
      context.fillText(fitCanvasText(context, value, widths[columnIndex] - 16), x + 8, y + rowHeight / 2);
      context.strokeStyle = "#deddd5";
      context.strokeRect(x, y, widths[columnIndex], rowHeight);
    });
  });
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(image => image ? resolve(image) : reject(new Error("Could not encode the leaderboard image.")), "image/png");
  });
  const filename = title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".png";
  return new File([blob], filename, { type: "image/png" });
}

function downloadImage(image) {
  const url = URL.createObjectURL(image);
  const link = document.createElement("a");
  link.href = url;
  link.download = image.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shareLeaderboard(title, rows, matchRows) {
  try {
    const image = await createLeaderboardImage(title, rows, matchRows);
    if (typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [image] })) {
      await navigator.share({ files: [image], title, text: "Choose an app in the share sheet to send this leaderboard image." });
      showMessage("Leaderboard image shared successfully.", "success");
    } else {
      downloadImage(image);
      showMessage("This browser cannot share image files directly. The PNG was downloaded for you to share.", "error");
    }
  } catch (error) {
    if (error.name !== "AbortError") showMessage(error.message, "error");
  }
}

async function saveLeaderboard(title, rows, matchRows) {
  try {
    downloadImage(await createLeaderboardImage(title, rows, matchRows));
    showMessage(title + " saved as a PNG image.", "success");
  } catch (error) {
    showMessage("Could not save " + title + ": " + error.message, "error");
  }
}

function renderLeaderboard(rows, title, isOverall, matchRows = []) {
  const section = document.createElement("section");
  section.className = "leaderboard";
  const heading = document.createElement("div");
  heading.className = "leaderboard-heading";
  const headingContent = document.createElement("div");
  const titleElement = document.createElement("h2");
  titleElement.textContent = title;
  const summary = document.createElement("p");
  summary.className = "hint";
  summary.textContent = rows.length + " teams · total = placement points + kills"
    + (isOverall && rows.some(row => row.is_champion)
      ? " · Champion Rush winner ranks first; remaining teams are ranked by points, then tie-breaks"
      : "");
  headingContent.append(titleElement, summary);

  const wrap = document.createElement("div");
  wrap.className = "table-scroll";
  const table = document.createElement("table");
  table.className = "result-table";
  const header = document.createElement("thead");
  const headingRow = document.createElement("tr");
  const labels = ["Rank", "Slot", "Team", ...(isOverall
    ? Array.from({ length: rows[0].match_placements.length }, (_, index) => "Match " + (index + 1))
    : ["Placement"]), "Booyahs", "Place pts", "Kills", "Total", "Champion Rush", "Tie-break"];
  labels.forEach(label => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    headingRow.append(th);
  });
  header.append(headingRow);
  const body = document.createElement("tbody");
  rows.forEach(row => {
    const tr = document.createElement("tr");
    const cells = [
      { text: row.rank, className: "rank" },
      { text: row.slot },
      { text: row.team, className: "team-name" },
      ...(isOverall ? getMatchKills(matchRows, row.team) : [row.match_placements[0]]).map(value => ({ text: value === null ? "—" : value })),
      { text: row.booyahs },
      { text: row.placement_points },
      { text: row.kills },
      { text: row.total_points, className: "total" },
      { text: championRushStatus(row) }
    ];
    cells.forEach(item => {
      const td = document.createElement("td");
      td.textContent = String(item.text);
      if (item.className) td.className = item.className;
      tr.append(td);
    });
    const tie = document.createElement("td");
    if (row.is_champion || row.tie_breaker === "Winner") {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = row.is_champion ? "Champion Rush Winner" : "Winner";
      tie.append(badge);
    } else {
      tie.textContent = row.tie_breaker;
      if (row.is_tied) tie.className = "tie";
    }
    tr.append(tie);
    body.append(tr);
  });
  table.append(header, body);
  wrap.append(table);

  const actions = document.createElement("div");
  actions.className = "button-row result-actions";
  const share = document.createElement("button");
  share.type = "button";
  share.className = "button button-secondary";
  share.textContent = "Share result";
  share.addEventListener("click", () => shareLeaderboard(title, rows, matchRows));
  const save = document.createElement("button");
  save.type = "button";
  save.className = "button button-secondary";
  save.textContent = "Save result";
  save.addEventListener("click", () => saveLeaderboard(title, rows, matchRows));
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "button button-quiet";
  toggle.textContent = "Hide leaderboard";
  toggle.addEventListener("click", () => {
    wrap.hidden = !wrap.hidden;
    toggle.textContent = wrap.hidden ? "Show leaderboard" : "Hide leaderboard";
    if (wrap.hidden) section.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  actions.append(share, save, toggle);
  heading.append(headingContent);
  section.append(heading, wrap, actions);
  leaderboards.append(section);
}

function renderStandings(rows, matchRows) {
  leaderboards.replaceChildren();
  matchRows.forEach((match, index) => renderLeaderboard(match, "Match " + (index + 1) + " leaderboard", false));
  renderLeaderboard(rows, "Overall standings leaderboard", true, matchRows);
  standingsPanel.hidden = false;
  standingsPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

const placementPoints = [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0];

function buildStandings(rows, matchCount, championTeam = null) {
  const sorted = [...rows].sort((a, b) =>
    b.total_points - a.total_points || b.booyahs - a.booyahs || b.kills - a.kills
  );
  const standings = [];
  let rank = 1;
  if (championTeam) {
    const champion = sorted.find(row => row.team === championTeam);
    standings.push({
      ...champion,
      rank: 1,
      match_placements: Array.from({ length: matchCount }, (_, index) => champion.match_placements[index] ?? null),
      tie_breaker: "Champion Rush Winner",
      is_tied: false,
      is_champion: true
    });
    sorted.splice(sorted.indexOf(champion), 1);
    rank = 2;
  }

  for (let start = 0; start < sorted.length;) {
    let end = start + 1;
    while (
      end < sorted.length
      && sorted[start].total_points === sorted[end].total_points
      && sorted[start].booyahs === sorted[end].booyahs
      && sorted[start].kills === sorted[end].kills
    ) end += 1;
    const group = sorted.slice(start, end);
    let sharedMatch = null;
    if (group.length > 1) {
      for (let match = matchCount - 1; match >= 0; match -= 1) {
        if (group.every(row => row.match_placements[match] !== null)) {
          sharedMatch = match;
          break;
        }
      }
      if (sharedMatch !== null) {
        group.sort((a, b) => a.match_placements[sharedMatch] - b.match_placements[sharedMatch]);
      }
    }

    group.forEach(row => {
      standings.push({
        ...row,
        rank,
        match_placements: Array.from({ length: matchCount }, (_, index) => row.match_placements[index] ?? null),
        tie_breaker: group.length === 1
          ? (rank === 1 ? "Winner" : "—")
          : sharedMatch === null
            ? "Still tied — no shared match"
            : "Match " + (sharedMatch + 1) + ": placed " + row.match_placements[sharedMatch],
        is_tied: group.length > 1 && sharedMatch === null,
        is_champion: false
      });
    });
    rank += group.length;
    start = end;
  }
  return standings;
}

function calculateResults(payload) {
  if (!payload.matches.length) throw new Error("Add at least one match before calculating.");
  const teamsByName = new Map(payload.teams.map(team => [team.name.toLocaleLowerCase(), team]));
  const stats = new Map(payload.teams.map(team => [team.name, {
    team: team.name,
    slot: team.slot,
    placement_points: 0,
    kills: 0,
    booyahs: 0,
    total_points: 0,
    match_placements: []
  }]));
  const matchStats = [];
  const eligibleBeforeMatches = [];
  let championTeam = null;

  payload.matches.forEach((match, matchIndex) => {
    const matchNumber = matchIndex + 1;
    const placed = match.results.filter(result => result.placement !== null);
    if (!placed.length) throw new Error("Enter at least one placement for Match " + matchNumber + ".");
    const usedTeams = new Set();
    const usedPlacements = new Set();
    const matchRows = [];
    eligibleBeforeMatches.push(new Set(
      [...stats.values()].filter(row => row.total_points >= 60).map(row => row.team)
    ));

    match.results.forEach(result => {
      const team = teamsByName.get(result.team.toLocaleLowerCase());
      if (!team) throw new Error("Match " + matchNumber + " contains an unknown team.");
      const row = stats.get(team.name);
      if (usedTeams.has(team.name)) throw new Error(team.name + " is listed more than once in Match " + matchNumber + ".");
      usedTeams.add(team.name);
      if (result.slot !== team.slot) throw new Error(team.name + " is assigned to slot " + team.slot + ", not slot " + result.slot + ".");
      if (result.placement === null) {
        if (result.kills !== 0) throw new Error(team.name + " needs a placement if kills are entered in Match " + matchNumber + ".");
        row.match_placements[matchIndex] = null;
        return;
      }

      const placement = Number(result.placement);
      if (!Number.isSafeInteger(placement) || placement < 1 || placement > placed.length) {
        throw new Error(team.name + "'s placement in Match " + matchNumber + " must be between 1 and " + placed.length + ".");
      }
      if (usedPlacements.has(placement)) throw new Error("Placement " + placement + " is used more than once in Match " + matchNumber + ".");
      usedPlacements.add(placement);
      if (!Number.isSafeInteger(result.kills) || result.kills < 0) {
        throw new Error(team.name + "'s kills in Match " + matchNumber + " must be a whole number.");
      }

      const points = placementPoints[placement - 1];
      row.placement_points += points;
      row.kills += result.kills;
      row.total_points += points + result.kills;
      row.booyahs += placement === 1 ? 1 : 0;
      row.match_placements[matchIndex] = placement;
      matchRows.push({
        team: team.name,
        slot: team.slot,
        placement_points: points,
        kills: result.kills,
        booyahs: placement === 1 ? 1 : 0,
        total_points: points + result.kills,
        match_placements: [placement]
      });
      if (championTeam === null && eligibleBeforeMatches[matchIndex].has(team.name) && placement === 1) {
        championTeam = team.name;
      }
    });
    matchStats.push(matchRows);
  });

  const inactive = [...stats.values()].filter(row => !row.match_placements.some(placement => placement !== null));
  if (inactive.length) {
    throw new Error("Enter a result for each team at least once: " + inactive.map(row => row.team).join(", "));
  }

  const standings = buildStandings([...stats.values()], payload.matches.length, championTeam);
  standings.forEach(row => {
    row.champion_rush_eligible = championTeam === null && row.total_points >= 60;
  });

  let championDecided = false;
  const matchStandings = matchStats.map((rows, matchIndex) => {
    const currentStandings = buildStandings(rows, 1);
    const eligible = eligibleBeforeMatches[matchIndex];
    const championWinsMatch = championTeam !== null
      && eligible.has(championTeam)
      && currentStandings.some(row => row.team === championTeam && row.match_placements[0] === 1);
    currentStandings.forEach(row => {
      row.champion_rush_eligible = eligible.has(row.team);
      row.is_champion = row.team === championTeam && (championDecided || championWinsMatch);
    });
    if (championWinsMatch) championDecided = true;
    return currentStandings;
  });

  return { standings, match_standings: matchStandings };
}

addTeamButton.addEventListener("click", () => addTeamRow());
document.getElementById("add-match").addEventListener("click", addMatch);
document.getElementById("add-match-bottom").addEventListener("click", addMatch);
document.getElementById("reset").addEventListener("click", () => window.location.reload());
document.getElementById("calculate").addEventListener("click", () => {
  clearMessage();
  try {
    const result = calculateResults(getPayload());
    renderStandings(result.standings, result.match_standings);
    showMessage("Standings calculated successfully.", "success");
  } catch (error) {
    showMessage(error.message, "error");
  }
});

addTeamRow(1);

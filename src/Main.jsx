import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { supabase, writeCount } from "./supabase.js";
import { loadAll, takeEarly } from "./data.js";
import ShareSeason, { ShareOne, Tick } from "./ShareSeason.jsx";
import { capitalize, capitalizeName, matchesAll, safeUrl, raceKey, findKnownRace } from "./text.js";
import { InviteRace, InviteCard, InviteLine, InviteInbox, inviteBox, nameList } from "./InviteRace.jsx";
import { raceResults } from "./results.js";
import { raceGroups, distanceText, distanceKm, findDistance, cleanDistance } from "./groups.js";
import { buildNews } from "./news.js";
import { suggestRaces, racesAgain } from "./suggest.js";
import { racePath, raceUrl, sharedRace, sharedBy, clearSharedRace } from "./link.js";
import { loadSender } from "./overview.js";
import { alsoRun, popularNear, runTogetherAgain, missingResult, pickNudge, shown, answered, askHome, days as daysFrom } from "./nudge.js";
import { Ask, Buttons, AgainTogether, HowDidItGo, NextRace, AddedRace, MiniRace, InvitedBy, HomeScreenCard, canInstall } from "./Prompts.jsx";
import { Backdrop, Screen, FONT, ACCENT, ACCENT_SOFT, INK, T1, T2, T3, LINE, EDGE, DANGER, glass, solidGlass, inner, primary, secondary, input, eyebrow, bigNumber, OutArrow, Chip, TypeChips, RACE_TYPES } from "./theme.jsx";

const formatDate = (dateStr) => {
  const d = new Date(dateStr + "T00:00:00");
  const mo = ["jan","feb","mar","apr","mai","jun","jul","aug","sep","okt","nov","des"];
  return d.getDate() + ". " + mo[d.getMonth()] + " " + d.getFullYear();
};

// 19.–21. feb 2027, eller 30. jul – 1. aug 2027
const formatSpan = (from, to) => from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) + ".–" + formatDate(to) : formatDate(from).replace(/ \d+$/, "") + " – " + formatDate(to);

// «i dag», «i går» eller datoen
const formatEdited = (stamp) => {
  const d = new Date(stamp), now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (days <= 0) return "i dag";
  if (days === 1) return "i går";
  return formatDate(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"));
};

const getInitials = (first, last) => {
  return ((first || "")[0] || "").toUpperCase() + ((last || "")[0] || "").toUpperCase();
};

// Dempede blå- og grønntoner, så initialene skiller seg fra den varme grå bakgrunnen
const COLORS = ["#4A6186","#437380","#4C7A6C","#5A6B94"];
const colorFor = (id) => COLORS[id.charCodeAt(0) % COLORS.length];

const FYLKER = ["Agder","Akershus","Buskerud","Finnmark","Innlandet","Møre og Romsdal","Nordland","Oslo","Rogaland","Telemark","Troms","Trøndelag","Vestfold","Vestland","Østfold"];

const raceTypeLabel = (t) => { const m = RACE_TYPES.find((x) => x[0] === t); return m ? m[1] : ""; };
const EMPTY_RACE = { name: "", location: "", date: "", distance: "", country: "", type: "vei", website: "", indoor: false };
// Et banestevne er ett løp på lista. Hver løper velger øvelsene sine selv.
const MEET = "Flere øvelser";
const isMeet = (race) => !!race && race.distance === MEET;
const MEET_EVENTS = { inne: ["60 m", "200 m", "400 m", "800 m", "1500 m", "3000 m", "5000 m"], ute: ["100 m", "200 m", "400 m", "800 m", "1500 m", "3000 m", "3000 m hinder", "5000 m", "10 000 m"] };
const eventsOf = (entry) => ((entry && entry.event) || "").split(",").map((x) => x.trim()).filter(Boolean);
const inOut = (race) => race.type === "bane" && typeof race.indoor === "boolean" ? (race.indoor ? "Innendørs" : "Utendørs") : "";
const knownDistances = (k) => ((k && k.distances) || "").split(",").map((d) => d.trim()).filter((d) => /^\d+([.,]\d+)?\s?(km|m|mi|miles)$/i.test(d) || ["Maraton", "Halvmaraton", "Stafett"].includes(d));
const distanceChoices = (type, known) => {
  const own = knownDistances(known);
  if (own.length) return own;
  if (type === "bane") return [MEET, "800 m", "1500 m", "3000 m", "5000 m", "10 000 m"];
  if (type === "stafett") return ["Stafett"];
  return ["5 km", "10 km", "Halvmaraton", "Maraton"];
};

const parseGoalSeconds = (goal) => {
  if (!goal) return null;
  const parts = goal.replace(/\s/g, "").split(":").map(Number);
  if (parts.some(isNaN)) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1 && parts[0] > 0) return parts[0] * 60;
  return null;
};

const formatGoalTime = (h, m, s) => {
  if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  return m + ":" + String(s).padStart(2, "0");
};

const getMatchTolerance = (dist) => {
  const d = (dist || "").toLowerCase();
  if (d.includes("42") || d.includes("maraton")) return 300;
  if (d.includes("21") || d.includes("halv")) return 300;
  return 120;
};

const getDistanceCategory = (dist) => {
  const d = (dist || "").toLowerCase();
  if (d.includes("42") || (d.includes("maraton") && !d.includes("halv"))) return "maraton";
  if (d.includes("21") || d.includes("halv")) return "halvmaraton";
  if (d.includes("10")) return "10 km";
  if (d.includes("5")) return "5 km";
  return null;
};

// Fart per km. Bare når tid og distanse gir et troverdig tempo.
const paceOf = (result, dist) => {
  const secs = parseGoalSeconds(result), km = distanceKm(dist);
  if (!secs || !km) return "";
  const p = Math.round(secs / km);
  return p >= 130 && p <= 900 ? Math.floor(p / 60) + ":" + String(p % 60).padStart(2, "0") : "";
};

const daysUntil = (dateStr) => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((new Date(dateStr + "T00:00:00") - now) / 86400000);
};

const STAFETT_ETAPPER = [
  { nr: 1, dist: "1100m", fra: "Knud Knudsens plass", til: "Louises gate" },
  { nr: 2, dist: "1070m", fra: "Louises gate", til: "Wolffs gate" },
  { nr: 3, dist: "595m", fra: "Wolffs gate", til: "Wilhelm Færdens vei" },
  { nr: 4, dist: "1920m", fra: "Wilhelm Færdens vei", til: "Forskningsveien" },
  { nr: 5, dist: "1210m", fra: "Forskningsveien", til: "Holmenveien" },
  { nr: 6, dist: "1250m", fra: "Holmenveien", til: "Slemdal skole" },
  { nr: 7, dist: "1770m", fra: "Slemdal skole", til: "Besserud" },
  { nr: 8, dist: "1780m", fra: "Besserud", til: "Gressbanen" },
  { nr: 9, dist: "625m", fra: "Gressbanen", til: "Holmendammen" },
  { nr: 10, dist: "2860m", fra: "Holmendammen", til: "Frognerparken" },
  { nr: 11, dist: "1520m", fra: "Frognerparken", til: "Nordraaks gate" },
  { nr: 12, dist: "350m", fra: "Nordraaks gate", til: "Arno Bergs plass" },
  { nr: 13, dist: "1080m", fra: "Arno Bergs plass", til: "Camilla Collets vei" },
  { nr: 14, dist: "710m", fra: "Camilla Collets vei", til: "Bislettgata" },
  { nr: 15, dist: "535m", fra: "Bislettgata", til: "Mål" }
];

// Dagens dato der brukeren er. Med UTC ville det vært «i går» den første timen eller to etter midnatt.
const localDay = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
// Distansene man kan velge mellom i «Kommende løp»
const DISTANCE_GROUPS = [["5", "5 km", (k) => k >= 4.5 && k <= 5.5], ["10", "10 km", (k) => k >= 9.5 && k <= 10.5], ["21", "Halvmaraton", (k) => k >= 20.5 && k <= 22.5], ["42", "Maraton", (k) => k >= 41 && k <= 43.5], ["ultra", "Lengre enn maraton", (k) => k > 43.5]];
const isStafett = (raceName) => (raceName || "").toLowerCase().includes("holmenkollstafetten");

const fuzzyMatch = (input, target) => {
  const a = input.toLowerCase().replace(/[^a-zæøå0-9]/g, "");
  const b = target.toLowerCase().replace(/[^a-zæøå0-9]/g, "");
  if (a.length < 4) return false;
  if (b.includes(a) || a.includes(b)) return true;
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const idx = b.indexOf(a[i], Math.max(0, i - 2));
    if (idx !== -1 && Math.abs(idx - i) <= 2) matches++;
  }
  return matches / a.length > 0.85;
};

const getTempoGroups = (raceEntries, distance) => {
  const withGoals = raceEntries.map((e) => ({ ...e, secs: parseGoalSeconds(e.goal) })).filter((e) => e.secs);
  if (withGoals.length < 1) return [];
  const d = (distance || "").toLowerCase();
  var groups;
  if (d.includes("42") || (d.includes("maraton") && !d.includes("halv"))) {
    groups = [
      { label: "Sub 2:30", min: 0, max: 9000 },
      { label: "2:30–2:45", min: 9000, max: 9900 },
      { label: "2:45–3:00", min: 9900, max: 10800 },
      { label: "3:00–3:15", min: 10800, max: 11700 },
      { label: "3:15–3:30", min: 11700, max: 12600 },
      { label: "3:30–3:45", min: 12600, max: 13500 },
      { label: "3:45–4:00", min: 13500, max: 14400 },
      { label: "4:00–4:15", min: 14400, max: 15300 },
      { label: "4:15–4:30", min: 15300, max: 16200 },
      { label: "4:30–4:45", min: 16200, max: 17100 },
      { label: "4:45–5:00", min: 17100, max: 18000 },
      { label: "5:00–5:30", min: 18000, max: 19800 },
      { label: "5:30–6:00", min: 19800, max: 21600 },
      { label: "Over 6:00", min: 21600, max: 99999 }
    ];
  } else if (d.includes("21") || d.includes("halv")) {
    groups = [
      { label: "Sub 1:10", min: 0, max: 4200 },
      { label: "1:10–1:20", min: 4200, max: 4800 },
      { label: "1:20–1:30", min: 4800, max: 5400 },
      { label: "1:30–1:40", min: 5400, max: 6000 },
      { label: "1:40–1:50", min: 6000, max: 6600 },
      { label: "1:50–2:00", min: 6600, max: 7200 },
      { label: "2:00–2:10", min: 7200, max: 7800 },
      { label: "2:10–2:20", min: 7800, max: 8400 },
      { label: "2:20–2:30", min: 8400, max: 9000 },
      { label: "Over 2:30", min: 9000, max: 99999 }
    ];
  } else {
    groups = [
      { label: "Sub 35", min: 0, max: 2100 },
      { label: "35–40", min: 2100, max: 2400 },
      { label: "40–45", min: 2400, max: 2700 },
      { label: "45–50", min: 2700, max: 3000 },
      { label: "50–60", min: 3000, max: 3600 },
      { label: "60–70", min: 3600, max: 4200 },
      { label: "Over 70", min: 4200, max: 99999 }
    ];
  }
  return groups.map((g) => ({ ...g, count: withGoals.filter((e) => e.secs >= g.min && e.secs < g.max).length })).filter((g) => g.count > 0);
};

export default function Main({ session }) {
  const [view, setView] = useState("races");
  const [profile, setProfile] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [races, setRaces] = useState([]);
  const [entries, setEntries] = useState([]);
  const [invites, setInvites] = useState([]);
  const [inviteFor, setInviteFor] = useState(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [againPicked, setAgainPicked] = useState([]);
  const [againAll, setAgainAll] = useState(false);
  const [againSaving, setAgainSaving] = useState(false);
  const [againHidden, setAgainHidden] = useState(function() { try { return JSON.parse(localStorage.getItem("startlista-igjen")) || []; } catch { return []; } });
  const [follows, setFollows] = useState([]);
  const [guesses, setGuesses] = useState([]);
  const [guessOptions, setGuessOptions] = useState([]);
  const [editingGuessEntryId, setEditingGuessEntryId] = useState(null);
  const [guessOptionInputs, setGuessOptionInputs] = useState(["","",""]);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [selectedRace, setSelectedRace] = useState(null);
  const [showAddRace, setShowAddRace] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [newRace, setNewRace] = useState(EMPTY_RACE);
  const [selectedExisting, setSelectedExisting] = useState(null);
  const [goalForExisting, setGoalForExisting] = useState({ h: 0, m: 0, s: 0 });
  const [globalSearch, setGlobalSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [editFylke, setEditFylke] = useState("");
  const [editingFylke, setEditingFylke] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [editingGoalEntryId, setEditingGoalEntryId] = useState(null);
  const [editGoalH, setEditGoalH] = useState(0);
  const [editGoalM, setEditGoalM] = useState(0);
  const [editGoalS, setEditGoalS] = useState(0);
  const [fadeKey, setFadeKey] = useState(0);
  const [showAllRaces, setShowAllRaces] = useState(false);
  const [showAllTopRunners, setShowAllTopRunners] = useState(false);
  const [fylkeSaving, setFylkeSaving] = useState(false);
  const [fylkeLater, setFylkeLater] = useState(false);
  const [newGoalH, setNewGoalH] = useState(0);
  const [newGoalM, setNewGoalM] = useState(0);
  const [newGoalS, setNewGoalS] = useState(0);
  const [raceSortByTime, setRaceSortByTime] = useState(false);
  const [tempoFilter, setTempoFilter] = useState(null);
  const [fylkeFilter, setFylkeFilter] = useState(null);
  const [etappeFilter, setEtappeFilter] = useState(null);
  const [followMsg, setFollowMsg] = useState("");
  const [addRaceMsg, setAddRaceMsg] = useState("");
  const [editingResultId, setEditingResultId] = useState(null);
  const [resultH, setResultH] = useState(0);
  const [resultM, setResultM] = useState(0);
  const [resultS, setResultS] = useState(0);
  const [showReport, setShowReport] = useState(false);
  const [reportCategory, setReportCategory] = useState("");
  const [reportComment, setReportComment] = useState("");
  const [reportSent, setReportSent] = useState(false);
  const [showFollowing, setShowFollowing] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editingEmail, setEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [sinceLast, setSinceLast] = useState(null);
  const [editingReportId, setEditingReportId] = useState(null);
  const [reportText, setReportText] = useState("");
  const [knownRaces, setKnownRaces] = useState([]);
  const [popularIds, setPopularIds] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [peopleQuery, setPeopleQuery] = useState("");
  const [peopleFylke, setPeopleFylke] = useState("");
  const [peopleLimit, setPeopleLimit] = useState(20);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [savingRace, setSavingRace] = useState(false);
  const [resultRows, setResultRows] = useState([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [aheadLimit, setAheadLimit] = useState(6);
  const [eventFilter, setEventFilter] = useState("");
  const [allYears, setAllYears] = useState(false);
  const [shareId, setShareId] = useState(null);
  const [distFilter, setDistFilter] = useState("");
  const [choosingDist, setChoosingDist] = useState(false);
  const [otherDist, setOtherDist] = useState(null);
  const [distPicked, setDistPicked] = useState(false);
  const [openEntry, setOpenEntry] = useState(null);
  const [openYears, setOpenYears] = useState([]);
  const [showShare, setShowShare] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const navIdx = useRef(0);
  const sharedId = useRef(null);
  const resume = useRef(null);
  const onPop = useRef(null);
  const openShared = useRef(null);
  const toastTimer = useRef(null);
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const userId = session.user.id;
  // Det forsiden har spurt om før (nudge.js). Lagres i databasen, så det gjelder på alle enhetene til brukeren.
  const [code, setCode] = useState(null);
  const [slotGone, setSlotGone] = useState(false);
  const [askWho, setAskWho] = useState(false);
  const [added, setAdded] = useState(null);
  const [nextAfter, setNextAfter] = useState(null);
  const [invitedBy, setInvitedBy] = useState(null);
  const [monthFilter, setMonthFilter] = useState("");
  const [kmFilter, setKmFilter] = useState("");
  const [nudging, setNudging] = useState(false);
  const [weekAll, setWeekAll] = useState(false);
  const seen = useRef({});
  const seenInDb = useRef(false);
  const slot = useRef(null);
  const adding = useRef(new Set());
  const saveSeen = function(patch) {
    seen.current = { ...seen.current, ...patch };
    try { localStorage.setItem("startlista-sett-" + userId, JSON.stringify(seen.current)); } catch { /* huskes i databasen */ }
    if (seenInDb.current) supabase.from("nudges").upsert({ user_id: userId, seen: seen.current, updated_at: new Date().toISOString() }, { onConflict: "user_id" }).then(function() {}, function() {});
  };
  const startSeen = function(fromDb) {
    var local = {};
    try { local = JSON.parse(localStorage.getItem("startlista-sett-" + userId)) || {}; } catch { /* ingenting husket her */ }
    seenInDb.current = !!fromDb;
    seen.current = { ...local, ...(fromDb || {}) };
    if (!seen.current.visitAt || Date.now() - Date.parse(seen.current.visitAt) > 6 * 3600 * 1000) saveSeen({ visits: (seen.current.visits || 0) + 1, visitAt: new Date().toISOString() });
  };

  // Swipe back gesture - only triggers on clear horizontal swipe from left edge
  var handleTouchStart = function(e) {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };
  var handleTouchEnd = function(e) {
    if (touchStartX.current === null || touchStartY.current === null) return;
    var diffX = e.changedTouches[0].clientX - touchStartX.current;
    var diffY = Math.abs(e.changedTouches[0].clientY - touchStartY.current);
    var startX = touchStartX.current;
    touchStartX.current = null;
    touchStartY.current = null;
    // Only trigger if: started near left edge, horizontal > 120px, and horizontal > 3x vertical
    if (startX < 40 && diffX > 120 && diffX > diffY * 3) {
      if (view === "race" || view === "profile") goBack();
    }
  };

  const fetchedAt = useRef(0);
  const fill = function(all) {
    setKnownRaces(all.knownRaces);
    setResultRows(all.results);
    setInvites(all.invites);
    setPopularIds(all.popular);
    setProfile(all.profile);
    setProfiles(all.profiles);
    setRaces(all.races);
    setEntries(all.entries);
    setFollows(all.follows);
    setGuesses(all.guesses);
    setGuessOptions(all.guessOptions);
  };
  useEffect(() => {
    var cancelled = false;
    const load = async () => {
      setLoadError(false);
      const all = await (loadAttempt ? loadAll(userId) : takeEarly(userId));
      if (cancelled) return;
      if (!all) { setLoadError(true); return; }
      fill(all);
      fetchedAt.current = Date.now();
      startSeen(all.nudges);
      if (all.code) setCode(all.code);
      else supabase.rpc("my_code").then(function(res) { if (!cancelled && typeof res.data === "string") setCode(res.data); }, function() {});
      var p = all.profile;

      // Compute "since last" data
      if (p.last_seen) {
        var now = new Date();
        var hoursSince = (now - new Date(p.last_seen)) / (1000 * 60 * 60);
        if (hoursSince >= 24) {
          var sinceData = buildNews({
            userId: userId, city: p.city, lastSeen: p.last_seen, today: localDay(now),
            profiles: all.profiles, races: all.races, entries: all.entries, follows: all.follows,
            invited: all.invites.filter(function(x) { return x.from_user === userId; })
          });
          if (sinceData.length > 0) setSinceLast(sinceData);
        }
      }

      setLoading(false);

      // Flyttes bare når det har gått et døgn. Ellers ville de som er innom hver dag, aldri fått se nytt siden sist.
      if (!p.last_seen || new Date() - new Date(p.last_seen) >= 24 * 60 * 60 * 1000) {
        supabase.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", userId).then(function() {}, function() {});
      }
    };
    load().catch(function() { if (!cancelled) setLoadError(true); });
    return function() { cancelled = true; };
  }, [userId, loadAttempt]);

  // Kommer man tilbake til en side som har ligget åpen, hentes nytt i det stille. Da ser man ikke gamle løp og løpere.
  useEffect(function() {
    var gone = false, busy = false;
    var back = function() {
      if (document.visibilityState !== "visible" || busy || !fetchedAt.current || Date.now() - fetchedAt.current < 15 * 60 * 1000) return;
      busy = true;
      var before = writeCount();
      loadAll(userId).then(function(all) {
        // Har man endret noe imens, beholdes det man ser
        if (gone || !all || writeCount() !== before) return;
        fill(all);
        fetchedAt.current = Date.now();
      }).catch(function() {}).finally(function() { busy = false; });
    };
    document.addEventListener("visibilitychange", back);
    return function() { gone = true; document.removeEventListener("visibilitychange", back); };
  }, [userId]);

  // Nettleserens tilbakeknapp. Må ligge før all tidlig retur, ellers krasjer React når lastingen er ferdig.
  useEffect(function() {
    // Oppdaterer man siden, ligger stedet man var fortsatt i historikken. Da blir man værende der.
    var was = window.history.state;
    if (was && was.sl && was.view) {
      resume.current = was;
      navIdx.current = was.idx || 0;
    } else {
      sharedId.current = sharedRace();
      window.history.replaceState({ sl: true, idx: 0, view: "races" }, "", "/");
      navIdx.current = 0;
    }
    var handler = function(e) { if (onPop.current) onPop.current(e.state); };
    window.addEventListener("popstate", handler);
    return function() { window.removeEventListener("popstate", handler); };
  }, []);

  const ready = !loading && !!profile;
  // Databasen noterer når profilen sist ble endret. Hentes på nytt etter hver endring, så egen profil viser det samme som andre ser.
  const editKey = !ready ? null : JSON.stringify([profile.first_name, profile.last_name, profile.city, profile.is_private, entries.filter(function(e) { return e.user_id === userId; }).map(function(e) { return [e.id, e.goal, e.result, e.report]; })]);
  const lastEditKey = useRef(null);
  useEffect(function() {
    if (!editKey) return;
    var first = lastEditKey.current === null;
    lastEditKey.current = editKey;
    if (first) return;
    var gone = false;
    supabase.from("profiles").select("updated_at").eq("id", userId).single().then(function(res) {
      if (gone || !res.data) return;
      var at = res.data.updated_at;
      setProfiles(function(prev) { return prev.map(function(p) { return p.id === userId ? { ...p, updated_at: at } : p; }); });
      setSelectedProfile(function(prev) { return prev && prev.id === userId ? { ...prev, updated_at: at } : prev; });
    }, function() {});
    return function() { gone = true; };
  }, [editKey]);
  // Det forsiden spurte om, huskes først når det faktisk er vist
  useEffect(function() {
    var s = slot.current;
    if (!ready || !s || s.noted || slotGone) return;
    s.noted = true;
    if (s.nudge) saveSeen(shown(seen.current, localDay(), s.nudge.kind));
    if (s.home && seen.current.home !== localDay()) saveSeen({ home: localDay(), homeNo: false });
  });
  // Før skjermen tegnes, så forsiden ikke blinker forbi
  useLayoutEffect(function() { if (ready && openShared.current) openShared.current(); }, [ready]);

  if (loadError) {
    return (
      <Screen>
        <div role="alert">
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.4px", marginBottom: 28 }}>startlista</div>
          <h1 style={{ fontSize: 26, fontWeight: 500, letterSpacing: "-0.6px", margin: "0 0 8px" }}>Fikk ikke hentet startlista</h1>
          <div style={{ fontSize: 14, color: T2, lineHeight: 1.5, marginBottom: 24 }}>Sjekk nettforbindelsen og prøv igjen.</div>
          <button onClick={function() { setLoading(true); setLoadError(false); setLoadAttempt(function(n) { return n + 1; }); }} style={primary}>Prøv igjen</button>
          <button onClick={function() { supabase.auth.signOut({ scope: "local" }); }} style={{ ...secondary, marginLeft: 8 }}>Logg ut</button>
        </div>
      </Screen>
    );
  }

  if (loading || !profile) {
    var bone = function(h) { return <div className="bone" style={{ ...glass, height: h, borderRadius: 22 }} />; };
    return (
      <div aria-busy="true" aria-label="Laster startlista" style={{ minHeight: "100vh", fontFamily: FONT, color: T1 }}>
        <Backdrop />
        <style>{"@keyframes bonePulse{0%,100%{opacity:1}50%{opacity:0.5}} .bone{animation:bonePulse 1.4s ease-in-out infinite} @media(prefers-reduced-motion:reduce){.bone{animation:none}}"}</style>
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "18px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.4px", marginBottom: 96 }}>startlista</div>
          {bone(50)}{bone(250)}{bone(210)}
        </div>
      </div>
    );
  }

  var toast = function(text, ms) {
    setAddRaceMsg(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(function() { setAddRaceMsg(""); }, ms || 3000);
  };
  // Sant hvis lagringen feilet. Da vises en melding, og skjermen skal ikke endres.
  var failed = function(res) {
    if (!res || !res.error) return false;
    if (res.status === 401) {
      // Innloggingen er borte. Si det som det er, og gå til innloggingen i stedet for å be om bedre nett.
      toast("Du er logget ut. Logg inn igjen for å lagre.", 4000);
      setTimeout(function() { supabase.auth.signOut({ scope: "local" }); }, 2500);
      return true;
    }
    toast("Kunne ikke lagre. Sjekk nettet og prøv igjen.", 3500);
    return true;
  };

  var fullName = function(p) { return p.first_name + " " + p.last_name; };
  var myEntries = entries.filter(function(e) { return e.user_id === userId; });
  var followingIds = follows;
  var today = localDay();
  var totalUsers = profiles.length;

  var nav = function(fn) { setFadeKey(function(k) { return k + 1; }); fn(); window.scrollTo(0, 0); };
  var goalStr = function(h, m, s) { return (h === 0 && m === 0 && s === 0) ? "" : formatGoalTime(h, m, s); };
  var raceLocation = function(race) {
    var place = (race.location || "").trim(), land = (race.country || "").trim();
    if (/^usa$/i.test(land)) land = "USA";
    return place + (land && !/^(norge|noreg|norway)$/i.test(land) ? ", " + land : "");
  };
  var displayDistance = function(dist) { if (!dist) return ""; if (dist === "21.0975 km") return "Halvmaraton"; if (dist === "42.195 km") return "Maraton"; return dist; };
  var entryDistance = function(race, entry) { return isMeet(race) && entry && entry.event ? entry.event : displayDistance(race.distance); };
  var clearSearch = function() { setGlobalSearch(""); };

  // Andre del av registreringen. Fylket lagres i det man velger det, og forsiden finner løpene i nærheten på nytt.
  var saveFylke = async function(f) {
    if (!f || fylkeSaving) return;
    setFylkeSaving(true);
    var res = await supabase.from("profiles").update({ city: f }).eq("id", userId);
    setFylkeSaving(false);
    if (failed(res)) return;
    slot.current = null; setSlotGone(true);
    setProfile(function(prev) { return { ...prev, city: f }; });
    setProfiles(function(prev) { return prev.map(function(p) { return p.id === userId ? { ...p, city: f } : p; }); });
    toast("Lagret. Nå ser du mer fra " + f + ".", 3000);
  };

  var toggleFollow = async function(tid) {
    if (adding.current.has(tid)) return;
    adding.current.add(tid);
    try { await changeFollow(tid); } finally { adding.current.delete(tid); }
  };
  var changeFollow = async function(tid) {
    var targetProfile = profiles.find(function(p) { return p.id === tid; });
    var targetName = targetProfile ? targetProfile.first_name : "";
    if (followingIds.includes(tid)) {
      if (failed(await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", tid))) return;
      setFollows(function(prev) { return prev.filter(function(id) { return id !== tid; }); });
    } else {
      var res = await supabase.from("follows").insert({ follower_id: userId, following_id: tid });
      if (!(res.error && res.error.code === "23505") && failed(res)) return; // følger man alt, er det i orden
      setFollows(function(prev) { return prev.includes(tid) ? prev : [...prev, tid]; });
      setFollowMsg({ text: "Du følger nå " + targetName, profileId: tid });
      setTimeout(function() { setFollowMsg(""); }, 3000);
    }
  };

  // Alle måter å legge inn et løp på går hit. To raske trykk gir ett løp, og ligger løpet der alt (for eksempel fra en annen telefon),
  // hentes det i stedet for å gi en feilmelding. Gir påmeldingen tilbake, eller null når den ikke ble lagret.
  var saveEntry = async function(raceId, goal) {
    if (adding.current.has(raceId)) return null;
    adding.current.add(raceId);
    try {
      var res = await supabase.from("entries").insert({ user_id: userId, race_id: raceId, goal: goal || "", result: "" }).select().single();
      if (res.error && res.error.code === "23505") res = await supabase.from("entries").select("*").eq("user_id", userId).eq("race_id", raceId).single();
      if (failed(res) || !res.data) return null;
      var entry = res.data;
      setEntries(function(prev) { return prev.some(function(e) { return e.id === entry.id; }) ? prev : [...prev, entry]; });
      return entry;
    } finally { adding.current.delete(raceId); }
  };
  var addRaceToMyList = async function(raceId) {
    if (myEntries.some(function(e) { return e.race_id === raceId; })) return true;
    if (!await saveEntry(raceId)) return false;
    var race = races.find(function(r) { return r.id === raceId; });
    if (!afterAdd(race)) toast(myEntries.length < 2 ? "Lagt til! Du kan sette tidsmål under Profil." : (race ? race.name.trim() : "Løpet") + " er lagt til", 3500);
    return true;
  };
  // Et nytt løp er lagt inn. Første gang: hvem skal du løpe med? Ellers: hva de andre på løpet også løper.
  var alsoFor = function(race, max) { return alsoRun({ name: race.name, userId: userId, today: today, races: races, entries: entries, groupOf: groupOf, max: max || 3 }); };
  var alsoLine = function(x) { return [raceLocation(x.race), distanceText(x.group)].filter(Boolean).join(" · "); };
  var afterAdd = function(race) {
    setNextAfter(null);
    if (!race || race.date < today) return false;
    if (!seen.current.first) { saveSeen({ first: today }); setAdded(null); setAskWho(true); setInviteFor(race.id); return true; }
    var items = alsoFor(race, 2);
    setAdded(items.length ? { race: race, items: items } : null);
    return items.length > 0;
  };
  // Har løpet flere distanser, velges den på løpssiden
  var addOrOpen = function(x) { setAdded(null); if (x.group && x.group.distances.length > 1) { setNextAfter(null); openRace(x.race.id); setChoosingDist(true); } else addRaceToMyList(x.race.id); };
  var nudgeDone = function(yes) { saveSeen(answered(seen.current, yes)); setSlotGone(true); };
  var againTogether = async function(n) {
    if (nudging) return;
    setNudging(true);
    var race = n.race;
    if (!race) {
      var d = n.distance && findDistance(n.group, n.distance);
      race = d ? d.race : n.group.main;
      if (!await saveEntry(race.id)) { setNudging(false); return; }
    }
    var got = await sendInvites(race, n.people);
    setNudging(false);
    if (!got && !n.race) { nudgeDone(true); return; }
    if (!got) return;
    if (!seen.current.first) saveSeen({ first: today, second: today });
    nudgeDone(true);
    toast((n.race ? "" : race.name.trim() + " er lagt til. ") + "Sendt til " + nameList(n.people.map(function(id) { return profiles.find(function(p) { return p.id === id; }); }).filter(Boolean)), 4000);
  };

  // «Skal du løpe disse igjen?»: legger inn alle de avkryssede på én gang
  var addPicked = async function(list) {
    if (againSaving || !list.length) return;
    setAgainSaving(true);
    var res = await supabase.from("entries").insert(list.map(function(x) { return { user_id: userId, race_id: x.race.id, goal: "", result: "" }; })).select();
    // Ligger ett av dem der alt, tas de ett og ett, så resten ikke stopper
    if (res.error && res.error.code === "23505") {
      for (var i = 0; i < list.length; i++) if (!await saveEntry(list[i].race.id)) { setAgainSaving(false); return; }
      res = { data: [] };
    }
    setAgainSaving(false);
    if (failed(res)) return;
    setEntries(function(prev) { return [...prev, ...(res.data || [])]; });
    setAgainPicked([]);
    if (seen.current.first || !afterAdd(list[0].race)) toast(list.length === 1 ? list[0].race.name + " er lagt til" : list.length + " løp er lagt til", 3500);
  };
  var hideAgain = function(list) {
    var ids = againHidden.concat(list.map(function(x) { return x.id; }));
    setAgainHidden(ids); setAgainPicked([]);
    try { localStorage.setItem("startlista-igjen", JSON.stringify(ids)); } catch { /* skjules bare til siden lastes på nytt */ }
  };

  // Forslag til løp: send, og svar på dem man har fått
  var sendInvites = async function(race, ids) {
    var res = await supabase.rpc("send_invites", { p_race: race.id, p_to: ids });
    if (res.error) { toast(/For mange/.test(res.error.message || "") ? "Du har sendt mange invitasjoner i dag. Prøv igjen i morgen." : "Kunne ikke sende. Sjekk nettet og prøv igjen.", 4000); return null; }
    // Er noen alt invitert fra før, er det like riktig å vise det som sendt
    var got = ids;
    if (!seen.current.sent) saveSeen({ sent: true });
    setInvites(function(prev) { return prev.concat(got.map(function(id) { return { id: "ny" + race.id + id, race_id: race.id, from_user: userId, to_user: id, created_at: new Date().toISOString() }; })); });
    return got;
  };
  var undoInvite = async function(raceIds, id) {
    if (failed(await supabase.rpc("withdraw_invite", { p_races: raceIds, p_to: id }))) return;
    setInvites(function(prev) { return prev.filter(function(x) { return !(x.from_user === userId && x.to_user === id && raceIds.includes(x.race_id)); }); });
  };
  var clearInvites = async function(list) {
    if (answering) return;
    var ids = list.flatMap(function(x) { return x.ids; });
    setAnswering(true);
    var res = await supabase.rpc("answer_invites", { p_ids: ids, p_accept: false, p_race: null });
    setAnswering(false);
    if (failed(res)) return;
    if (list.length === incoming.length) setInboxOpen(false);
    setInvites(function(prev) { return prev.filter(function(i) { return !ids.includes(i.id); }); });
  };
  var answerInvite = async function(x, yes) {
    if (answering) return;
    setAnswering(true);
    var res = await supabase.rpc("answer_invites", { p_ids: x.ids, p_accept: yes, p_race: yes ? x.race.id : null });
    setAnswering(false);
    if (failed(res)) return;
    if (incoming.length < 2) setInboxOpen(false);
    setInvites(function(prev) { return prev.filter(function(i) { return !x.ids.includes(i.id); }); });
    if (yes) {
      setEntries(function(prev) { return prev.concat((res.data || []).filter(function(e) { return !prev.some(function(o) { return o.id === e.id; }); })); });
      toast(x.race.name.trim() + " er lagt til i dine løp", 3500);
    }
  };

  // Velg distanse på et løp, eller bytt den man har. Et tidsmål gjelder bare distansen det ble satt for.
  var chooseDistance = async function(race, own) {
    if (own && own.race_id === race.id) { setChoosingDist(false); return; }
    if (!own) { if (!await addRaceToMyList(race.id)) return; }
    else {
      if (own.allow_guesses) await toggleAllowGuesses(own.id, true);
      if (failed(await supabase.from("entries").update({ race_id: race.id, goal: "", event: null }).eq("id", own.id))) return;
      setEntries(function(prev) { return prev.map(function(e) { return e.id === own.id ? { ...e, race_id: race.id, goal: "", event: null } : e; }); });
      toast("Byttet til " + displayDistance(race.distance));
    }
    setChoosingDist(false); setOtherDist(null); setDistFilter("");
  };
  var addDistance = async function(group, own) {
    if (savingRace) return;
    var dist = cleanDistance(otherDist);
    if (!dist) { toast("Skriv distansen som for eksempel 15 km", 3500); return; }
    var found = findDistance(group, dist);
    if (found) { chooseDistance(found.race, own); return; }
    var m = group.main;
    setSavingRace(true);
    var res = await supabase.from("races").insert({ name: m.name, location: m.location, date: m.date, distance: dist, country: m.country || "", user_created: true, type: m.type || null, website: m.website || null }).select().single();
    setSavingRace(false);
    if (failed(res)) return;
    setRaces(function(prev) { return [...prev, res.data].sort(function(a, b) { return a.date.localeCompare(b.date); }); });
    chooseDistance(res.data, own);
  };

  var toggleEvent = async function(entry, name) {
    var race = races.find(function(x) { return x.id === entry.race_id; });
    var chosen = eventsOf(entry);
    var next = chosen.includes(name) ? chosen.filter(function(x) { return x !== name; }) : chosen.concat(name);
    var order = MEET_EVENTS[race && race.indoor ? "inne" : "ute"];
    next.sort(function(a, b) { return order.indexOf(a) - order.indexOf(b); });
    var val = next.join(", ") || null;
    if (failed(await supabase.from("entries").update({ event: val }).eq("id", entry.id))) return;
    setEntries(function(prev) { return prev.map(function(e) { return e.id === entry.id ? { ...e, event: val } : e; }); });
  };

  var addExistingRace = async function() {
    if (!selectedExisting || myEntries.some(function(e) { return e.race_id === selectedExisting.id; })) return;
    var goal = goalStr(goalForExisting.h, goalForExisting.m, goalForExisting.s);
    if (!await saveEntry(selectedExisting.id, goal)) return;
    var meet = isMeet(selectedExisting) ? selectedExisting.id : null;
    if (!afterAdd(selectedExisting)) toast(selectedExisting.name + " er lagt til");
    setShowAddRace(false);
    setSelectedExisting(null);
    setGoalForExisting({ h: 0, m: 0, s: 0 });
    setSearchQuery("");
    if (meet) openRace(meet);
  };

  var addManualRace = async function() {
    if (savingRace || !newRace.name.trim() || !newRace.location.trim() || !newRace.date || !newRace.distance.trim()) return;
    var website = null;
    if (newRace.website.trim()) {
      website = safeUrl(newRace.website);
      if (!website) { toast("Nettadressen ser ikke riktig ut. Skriv den som www.eksempel.no", 4000); return; }
    }
    setSavingRace(true);
    var goal = goalStr(newGoalH, newGoalM, newGoalS);
    var name = capitalize(newRace.name);
    // Samme navn, dato og distanse = samme løp. Da brukes det som finnes, i stedet for å lage et duplikat.
    var plain = function(d) { return displayDistance(d).toLowerCase().replace(/\s/g, ""); };
    var race = races.find(function(r) { return r.date === newRace.date && raceKey(r.name) === raceKey(name) && plain(r.distance) === plain(newRace.distance); });
    if (race && myEntries.some(function(e) { return e.race_id === race.id; })) { setSavingRace(false); toast("Du har allerede lagt til dette løpet"); return; }
    if (!race) {
      var raceRes = await supabase.from("races").insert({
        name: name, location: capitalize(newRace.location),
        date: newRace.date, distance: newRace.distance.trim(),
        country: newRace.country.trim() ? capitalize(newRace.country) : "", user_created: true,
        type: newRace.type || null, website: website, ...(newRace.type === "bane" ? { indoor: !!newRace.indoor } : {})
      }).select().single();
      if (failed(raceRes)) { setSavingRace(false); return; }
      race = raceRes.data;
      setRaces(function(prev) { return [...prev, race].sort(function(a, b) { return a.date.localeCompare(b.date); }); });
    }
    var saved = await saveEntry(race.id, goal);
    setSavingRace(false);
    if (!saved) return;
    if (!afterAdd(race)) toast(race.name + " er lagt til");
    setShowAddRace(false);
    setManualMode(false);
    setNewRace(EMPTY_RACE);
    setNewGoalH(0); setNewGoalM(0); setNewGoalS(0);
    setSearchQuery("");
    if (isMeet(race)) go({ view: "race", rid: race.id, race: race }); // løpet er så nytt at det ikke ligger i lista ennå
  };

  // Fyller ut skjemaet fra løpsregisteret. Brukeren trenger bare å velge dato og distanse.
  var pickKnownRace = function(k) {
    var ds = knownDistances(k);
    setSelectedExisting(null);
    setManualMode(true);
    setNewRace({ name: k.name, location: k.location || "", date: "", distance: ds.length === 1 ? ds[0] : "", country: "Norge", type: k.type || "vei", website: k.website || "" });
  };

  var toggleAllowGuesses = async function(entryId, current) {
    var val = !current;
    if (!val) {
      // Turning off: remove options and guesses
      await supabase.from("guess_options").delete().eq("entry_id", entryId);
      setGuessOptions(function(prev) { return prev.filter(function(o) { return o.entry_id !== entryId; }); });
      setGuesses(function(prev) { return prev.filter(function(g) { return g.entry_id !== entryId; }); });
    }
    if (failed(await supabase.from("entries").update({ allow_guesses: val }).eq("id", entryId))) return;
    setEntries(function(prev) { return prev.map(function(e) { return e.id === entryId ? { ...e, allow_guesses: val } : e; }); });
    if (val) {
      setEditingGuessEntryId(entryId);
      setGuessOptionInputs(["", "", ""]);
    }
  };

  var saveGuessOptions = async function(entryId) {
    var opts = guessOptionInputs.filter(function(v) { return v.trim() !== ""; });
    if (opts.length < 2) { toast("Legg inn minst 2 alternativer", 2500); return; }
    // Remove old options first
    await supabase.from("guess_options").delete().eq("entry_id", entryId);
    var inserts = opts.map(function(label, i) { return { entry_id: entryId, label: label.trim(), sort_order: i }; });
    var res = await supabase.from("guess_options").insert(inserts).select();
    if (failed(res)) return;
    if (res.data) {
      setGuessOptions(function(prev) {
        var filtered = prev.filter(function(o) { return o.entry_id !== entryId; });
        return filtered.concat(res.data);
      });
    }
    setEditingGuessEntryId(null);
  };

  var submitVote = async function(entryId, optionId) {
    var existing = guesses.find(function(g) { return g.entry_id === entryId && g.guesser_id === userId; });
    if (existing) {
      if (failed(await supabase.from("guesses").update({ option_id: optionId }).eq("id", existing.id))) return;
      setGuesses(function(prev) { return prev.map(function(g) { return g.id === existing.id ? { ...g, option_id: optionId } : g; }); });
    } else {
      if (adding.current.has("tips" + entryId)) return;
      adding.current.add("tips" + entryId);
      var res = await supabase.from("guesses").insert({ entry_id: entryId, option_id: optionId, guesser_id: userId }).select().single();
      adding.current.delete("tips" + entryId);
      if (failed(res)) return;
      if (res.data) setGuesses(function(prev) { return [...prev, res.data]; });
    }
  };

  var removeEntry = async function(raceId) {
    if (failed(await supabase.from("entries").delete().eq("user_id", userId).eq("race_id", raceId))) return;
    setEntries(function(prev) { return prev.filter(function(e) { return !(e.user_id === userId && e.race_id === raceId); }); });
  };

  var updateGoal = async function(entryId) {
    var goal = goalStr(editGoalH, editGoalM, editGoalS);
    if (failed(await supabase.from("entries").update({ goal: goal }).eq("id", entryId))) return;
    setEntries(function(prev) { return prev.map(function(e) { return e.id === entryId ? { ...e, goal: goal } : e; }); });
    setEditingGoalEntryId(null);
  };

  var startEditGoal = function(entry) {
    var secs = parseGoalSeconds(entry.goal);
    if (secs) { setEditGoalH(Math.floor(secs / 3600)); setEditGoalM(Math.floor((secs % 3600) / 60)); setEditGoalS(secs % 60); }
    else { setEditGoalH(0); setEditGoalM(0); setEditGoalS(0); }
    setEditingGoalEntryId(entry.id);
  };

  var updateResult = async function(entryId, status) {
    await saveResult(entryId, status || goalStr(resultH, resultM, resultS));
  };
  var saveResult = async function(entryId, result) {
    if (failed(await supabase.from("entries").update({ result: result }).eq("id", entryId))) return false;
    var before = entries.find(function(e) { return e.id === entryId; });
    setEntries(function(prev) { return prev.map(function(e) { return e.id === entryId ? { ...e, result: result } : e; }); });
    setEditingResultId(null);
    // Første gang tiden legges inn, og løpet er ferskt: hva er ditt neste løp?
    var race = before && races.find(function(r) { return r.id === before.race_id; });
    if (race && result && !before.result && result !== "DNS" && daysFrom(race.date, today) <= 45) setNextAfter({ race: race, finished: result !== "DNF" });
    return true;
  };

  var startEditResult = function(entry) {
    var secs = parseGoalSeconds(entry.result);
    if (secs) { setResultH(Math.floor(secs / 3600)); setResultM(Math.floor((secs % 3600) / 60)); setResultS(secs % 60); }
    else { setResultH(0); setResultM(0); setResultS(0); }
    setEditingResultId(entry.id);
  };

  var submitReport = async function() {
    if (!reportCategory || !selectedRace) return;
    var res = await supabase.from("reports").insert({ race_id: selectedRace.id, user_id: userId, category: reportCategory, comment: reportComment });
    if (failed(res)) return;
    setShowReport(false);
    setReportCategory("");
    setReportComment("");
    setReportSent(true);
    setTimeout(function() { setReportSent(false); }, 3000);
  };

  var saveRaceReport = async function(entryId) {
    var text = reportText.trim();
    if (!text) return;
    if (failed(await supabase.from("entries").update({ report: text }).eq("id", entryId))) return;
    setEntries(function(prev) { return prev.map(function(e) { return e.id === entryId ? { ...e, report: text } : e; }); });
    setEditingReportId(null);
    setReportText("");
  };

  var deleteRaceReport = async function(entryId) {
    if (failed(await supabase.from("entries").update({ report: null }).eq("id", entryId))) return;
    setEntries(function(prev) { return prev.map(function(e) { return e.id === entryId ? { ...e, report: null } : e; }); });
    setEditingReportId(null);
    setReportText("");
  };

  var updateFylke = async function() {
    if (!editFylke) return;
    if (failed(await supabase.from("profiles").update({ city: editFylke }).eq("id", userId))) return;
    setProfile(function(prev) { return { ...prev, city: editFylke }; });
    setProfiles(function(prev) { return prev.map(function(p) { return p.id === userId ? { ...p, city: editFylke } : p; }); });
    setSelectedProfile(function(prev) { return prev && prev.id === userId ? { ...prev, city: editFylke } : prev; });
    setEditingFylke(false);
    setSettingsMessage("Fylke oppdatert");
    setTimeout(function() { setSettingsMessage(""); }, 2000);
  };

  var changePasswordFn = async function() {
    if (newPassword.length < 6) { setSettingsMessage("Minst 6 tegn"); return; }
    var res = await supabase.auth.updateUser({ password: newPassword });
    if (res.error) setSettingsMessage(res.error.message);
    else { setSettingsMessage("Passord endret"); setNewPassword(""); setChangingPassword(false); }
    setTimeout(function() { setSettingsMessage(""); }, 3000);
  };

  var deleteAccount = async function() {
    if (deletingAccount) return;
    setDeletingAccount(true);
    var res = await supabase.rpc("delete_user");
    if (res.error) {
      setDeletingAccount(false);
      setSettingsMessage("Kontoen ble ikke slettet. Prøv igjen, eller skriv til martin.brekke@hotmail.com.");
      return;
    }
    // Kontoen finnes ikke lenger på serveren, så bare innloggingen på denne enheten ryddes bort.
    await supabase.auth.signOut({ scope: "local" });
  };
  var sendFeedback = async function() {
    var text = feedbackText.trim();
    if (!text || sendingFeedback) return;
    setSendingFeedback(true);
    var res = await supabase.from("feedback").insert({ user_id: userId, message: text });
    setSendingFeedback(false);
    if (failed(res)) return;
    setShowFeedback(false);
    setFeedbackText("");
    toast("Takk! Tilbakemeldingen er sendt.");
  };
  var handleLogout = async function() { await supabase.auth.signOut(); window.history.replaceState({}, "", "/"); };

  var togglePrivate = async function() {
    if (savingPrivacy) return;
    var val = !profile.is_private;
    setSavingPrivacy(true);
    var res = await supabase.from("profiles").update({ is_private: val }).eq("id", userId);
    setSavingPrivacy(false);
    if (failed(res)) return;
    setProfile(function(prev) { return { ...prev, is_private: val }; });
    setProfiles(function(prev) { return prev.map(function(p) { return p.id === userId ? { ...p, is_private: val } : p; }); });
    setSelectedProfile(function(prev) { return prev && prev.id === userId ? { ...prev, is_private: val } : prev; });
    if (val) setPopularIds(function(prev) { return prev.filter(function(id) { return id !== userId; }); });
    toast(val ? "Kontoen din er nå privat" : "Kontoen din er synlig igjen");
  };

  var updateName = async function() {
    if (!editFirstName.trim() || !editLastName.trim()) { setSettingsMessage("Fyll inn fornavn og etternavn"); return; }
    var first = capitalizeName(editFirstName);
    var last = capitalizeName(editLastName);
    if (failed(await supabase.from("profiles").update({ first_name: first, last_name: last }).eq("id", userId))) return;
    setProfile(function(prev) { return { ...prev, first_name: first, last_name: last }; });
    setProfiles(function(prev) { return prev.map(function(p) { return p.id === userId ? { ...p, first_name: first, last_name: last } : p; }); });
    setSelectedProfile(function(prev) { return prev && prev.id === userId ? { ...prev, first_name: first, last_name: last } : prev; });
    setEditingName(false);
    setSettingsMessage("Navn oppdatert");
    setTimeout(function() { setSettingsMessage(""); }, 2000);
  };

  var changeEmailFn = async function() {
    if (!newEmail.trim() || !newEmail.includes("@")) { setSettingsMessage("Ugyldig e-postadresse"); return; }
    var res = await supabase.auth.updateUser({ email: newEmail.trim() });
    if (res.error) { setSettingsMessage(res.error.message); }
    else { setSettingsMessage("Bekreftelseslenke sendt til " + newEmail.trim()); setNewEmail(""); setEditingEmail(false); }
    setTimeout(function() { setSettingsMessage(""); }, 5000);
  };

  // All navigasjon går gjennom nettleserhistorikken, så tilbakeknappen og «Tilbake» alltid er enige.
  var show = function(state) {
    nav(function() {
      setView(state.view);
      setSelectedProfile(state.pid ? profiles.find(function(p) { return p.id === state.pid; }) || null : null);
      setSelectedRace(state.race ? state.race : state.rid ? races.find(function(r) { return r.id === state.rid; }) || null : null);
      setGlobalSearch(""); setShowSettings(false); setShowAllRaces(false); setShowFollowing(false); setShowAddRace(false);
      setRaceSortByTime(false); setTempoFilter(null); setFylkeFilter(null); setEtappeFilter(null); setEventFilter(""); setAllYears(false); setAdded(null); setNextAfter(null); setDistFilter(""); setChoosingDist(false); setOtherDist(null); setOpenEntry(null); setShowShare(false);
      setShowReport(false); setReportSent(false); setReportCategory(""); setReportComment("");
    });
  };
  var go = function(state) {
    var same = view === state.view && (!state.pid || (selectedProfile && selectedProfile.id === state.pid)) && (!state.rid || (selectedRace && selectedRace.id === state.rid));
    if (!same) {
      navIdx.current += 1;
      window.history.pushState({ sl: true, idx: navIdx.current, view: state.view, pid: state.pid, rid: state.rid }, "", state.rid ? racePath(state.rid) : "/");
    }
    show(state);
  };
  onPop.current = function(state) {
    if (state && state.sl) { navIdx.current = state.idx; show(state); }
    else { navIdx.current = 0; show({ view: "races" }); }
  };
  var openProfile = function(p) { go({ view: "profile", pid: p.id }); };
  var openRace = function(raceId) { go({ view: "race", rid: raceId }); };
  var goRaces = function() { go({ view: "races" }); };
  var goFeed = function() { go({ view: "feed" }); };
  var goPeople = function(query) { setPeopleQuery(typeof query === "string" ? query : ""); setPeopleFylke(""); setPeopleLimit(20); go({ view: "people" }); };
  // Kom hit fra en delt lenke: åpne løpet når dataene er på plass
  openShared.current = function() {
    var was = resume.current;
    resume.current = null;
    if (was && was.view !== "races") {
      var found = was.view === "race" ? races.some(function(r) { return r.id === was.rid; }) : was.view === "profile" ? profiles.some(function(p) { return p.id === was.pid; }) : true;
      if (found) show(was);
      else { window.history.replaceState({ sl: true, idx: navIdx.current, view: "races" }, "", "/"); }
      return;
    }
    var id = sharedId.current;
    if (!id) return;
    sharedId.current = null;
    var from = sharedBy();
    clearSharedRace();
    if (from && races.some(function(r) { return r.id === id; })) {
      Promise.all([loadSender(from, id), supabase.rpc("invite_sender", { p_code: from })]).then(function(got) {
        if (got[0] && got[1] && typeof got[1].data === "string") setInvitedBy({ ...got[0], id: got[1].data, race: id });
      }, function() {});
    }
    if (races.some(function(r) { return r.id === id; })) openRace(id);
    else toast("Fant ikke løpet. Det kan være slettet.", 4000);
  };
  var goBack = function() { if (navIdx.current > 0) window.history.back(); else goRaces(); };

  var openAddRace = function(manualName) {
    go({ view: "profile", pid: userId });
    setSelectedExisting(null); setSearchQuery("");
    setManualMode(!!manualName);
    if (manualName) setNewRace({ ...EMPTY_RACE, name: manualName });
    setShowAddRace(true);
    setTimeout(function() { var el = document.getElementById("add-race-panel"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 150);
  };

  // ── Løpere: søk og forslag ──
  var people = profiles.filter(function(p) { return p.id !== userId && (p.first_name || p.last_name); });
  // Private kontoer dukker bare opp når noen søker på navnet, aldri i oversikter eller på fylke.
  var openPeople = people.filter(function(p) { return !p.is_private; });
  var findPeople = function(q) {
    var byName = function(p) { return matchesAll(q, fullName(p)) ? 0 : 1; };
    var byFollow = function(p) { return followingIds.includes(p.id) ? 0 : 1; };
    // Treff på navn først, så de du følger, så alfabetisk
    return people.filter(function(p) { return matchesAll(q, p.is_private ? fullName(p) : fullName(p) + " " + (p.city || "")); }).sort(function(a, b) {
      return byName(a) - byName(b) || byFollow(a) - byFollow(b) || fullName(a).localeCompare(fullName(b), "nb");
    });
  };
  // ── Ett løp, flere distanser ──
  var groupOf = function(race) { return raceGroups(races).get(race.id) || { id: race.id, main: race, ids: [race.id], races: [race], distances: [{ label: race.distance, race: race, ids: [race.id] }] }; };
  var grouped = function(list) { var seen = []; return list.map(function(x) { return groupOf(x).main; }).filter(function(x) { return !seen.includes(x.id) && seen.push(x.id); }); };
  var sameRace = function(a, b) { return !!a && !!b && groupOf(a).id === groupOf(b).id; };
  var racesOf = function(pid) { return entries.filter(function(e) { return e.user_id === pid; }).map(function(e) { return races.find(function(r) { return r.id === e.race_id; }); }).filter(Boolean); };
  var personLine = function(p) {
    if (p.is_private && p.id !== userId) return [p.city, "privat konto"].filter(Boolean).join(" · ");
    var next = racesOf(p.id).filter(function(r) { return r.date >= today; }).sort(function(a, b) { return a.date.localeCompare(b.date); })[0];
    return [p.city, next ? "neste: " + next.name.trim() : ""].filter(Boolean).join(" · ");
  };
  var getPeopleSuggestions = function() {
    var mine = myEntries.map(function(e) { return e.race_id; });
    return openPeople.filter(function(p) { return !followingIds.includes(p.id); }).map(function(p) {
      var theirs = racesOf(p.id);
      var shared = grouped(theirs.filter(function(r) { return groupOf(r).ids.some(function(id) { return mine.includes(id); }); }));
      var ahead = shared.filter(function(r) { return r.date >= today; }).sort(function(a, b) { return a.date.localeCompare(b.date); });
      var sameFylke = p.city && p.city === profile.city;
      var score = ahead.length * 5 + (shared.length - ahead.length) * 2 + (sameFylke ? 1 : 0);
      if (score === 0 || theirs.length === 0) return null;
      var reason = ahead.length > 0 ? "Skal også løpe " + ahead[0].name.trim()
        : shared.length > 1 ? shared.length + " løp til felles"
        : shared.length === 1 ? "Har også " + shared[0].name.trim()
        : "Også fra " + p.city;
      return { profile: p, reason: reason, score: score + Math.min(theirs.length, 5) * 0.1 };
    }).filter(Boolean).sort(function(a, b) { return b.score - a.score || fullName(a.profile).localeCompare(fullName(b.profile), "nb"); }).slice(0, 10);
  };

  // ── Arrangørens nettside ──
  var raceWebsite = function(race) {
    var own = safeUrl(race.website);
    if (own) return own;
    var known = findKnownRace(race, knownRaces);
    return known ? safeUrl(known.website) : null;
  };
  var searchLink = function(race, extra) { return "https://www.google.com/search?q=" + encodeURIComponent([race.name.trim(), race.location.trim(), race.date.slice(0, 4), extra].join(" ")); };

  // Kommende løp først, så tidligere løp med de nyeste øverst
  var findRaces = function(q) {
    var hits = races.filter(function(r) { return matchesAll(q, [r.name, r.location, r.distance, r.country].join(" ")); });
    return hits.filter(function(r) { return r.date >= today; }).concat(hits.filter(function(r) { return r.date < today; }).reverse());
  };
  // Løp fra registeret som ikke allerede står med en kommende dato
  var findKnown = function(q) {
    return knownRaces.filter(function(k) { return matchesAll(q, k.name + " " + (k.location || "")) && !races.some(function(r) { return r.date >= today && findKnownRace(r, [k]); }); }).slice(0, 5);
  };
  var filteredRaces = grouped(findRaces(searchQuery)).slice(0, 20);
  var getSuggestions = function(name) { if (!name || name.length < 4) return []; return grouped(races.filter(function(r) { return fuzzyMatch(name, r.name) && !groupOf(r).ids.some(function(id) { return myEntries.some(function(e) { return e.race_id === id; }); }); })).slice(0, 3); };

  var getRaceSuggestions = function() {
    // Andre med omtrent samme tidsmål som deg på samme distanse
    var sameGoal = function(race) {
      var cat = getDistanceCategory(race.distance), tol = getMatchTolerance(race.distance);
      var goals = myEntries.filter(function(e) { var r = races.find(function(x) { return x.id === e.race_id; }); return r && cat && getDistanceCategory(r.distance) === cat; }).map(function(e) { return parseGoalSeconds(e.goal); }).filter(Boolean);
      return entries.filter(function(e) { var t = e.race_id === race.id && e.user_id !== userId && parseGoalSeconds(e.goal); return t && goals.some(function(g) { return Math.abs(t - g) <= tol; }); }).length;
    };
    return suggestRaces({ userId: userId, city: profile.city, today: today, races: races, entries: entries, profiles: profiles, follows: followingIds, categoryOf: getDistanceCategory, sameGoal: sameGoal });
  };
  // Hvorfor løpet foreslås, i én kort linje
  var suggestionReason = function(x) {
    var r = x.reason;
    var who = function(ids) { var p = profiles.find(function(q) { return q.id === ids[0]; }); return fullName(p) + (ids.length > 1 ? " +" + (ids.length - 1) : ""); };
    return r.type === "friends" ? who(r.ids) + " skal dit"
      : r.type === "own" ? "på lista di i " + r.year
      : r.type === "friendsThen" ? "i " + r.year + ": " + (r.ids.length > 1 ? r.ids.length + " du følger" : who(r.ids))
      : r.type === "near" ? r.count + " fra " + profile.city + " skal dit"
      : r.type === "goal" ? r.count + " med samme tidsmål"
      : r.type === "popular" ? "i " + r.year + ": " + r.count + " løpere"
      : r.count + " skal dit";
  };

  var getHeroRace = function() {
    // Priority 1: My own next race
    var myRaces = races.filter(function(r) { return r.date >= today && entries.some(function(e) { return e.race_id === r.id && e.user_id === userId; }); }).sort(function(a, b) {
      if (a.date === b.date) {
        var countA = entries.filter(function(e) { return e.race_id === a.id; }).length;
        var countB = entries.filter(function(e) { return e.race_id === b.id; }).length;
        return countB - countA;
      }
      return a.date.localeCompare(b.date);
    });
    // Priority 2: Next race where someone I follow is signed up
    var followingRaces = races.filter(function(r) { return r.date >= today && !myRaces.some(function(mr) { return mr.id === r.id; }) && entries.some(function(e) { return e.race_id === r.id && followingIds.includes(e.user_id); }); }).sort(function(a, b) {
      if (a.date === b.date) {
        var countA = entries.filter(function(e) { return e.race_id === a.id; }).length;
        var countB = entries.filter(function(e) { return e.race_id === b.id; }).length;
        return countB - countA;
      }
      return a.date.localeCompare(b.date);
    });
    var race = myRaces.length > 0 ? myRaces[0] : (followingRaces.length > 0 ? followingRaces[0] : null);
    if (!race) {
      // Priority 3: Most popular upcoming race (for new users)
      var popular = races.filter(function(r) { return r.date >= today; }).map(function(r) {
        return { race: r, count: entries.filter(function(e) { return e.race_id === r.id; }).length };
      }).filter(function(r) { return r.count > 0; }).sort(function(a, b) { return b.count - a.count; });
      if (popular.length > 0) {
        var popRace = popular[0].race;
        var popPs = entries.filter(function(e) { return e.race_id === popRace.id; }).map(function(e) { return profiles.find(function(p) { return p.id === e.user_id; }); }).filter(Boolean);
        return { race: popRace, participants: popPs, days: daysUntil(popRace.date), isOwn: false, isPopular: true };
      }
      return null;
    }
    var ps = entries.filter(function(e) { return e.race_id === race.id; }).map(function(e) { return profiles.find(function(p) { return p.id === e.user_id; }); }).filter(Boolean);
    var isOwn = myRaces.length > 0 && myRaces[0].id === race.id;
    return { race: race, participants: ps, days: daysUntil(race.date), isOwn: isOwn, isPopular: false };
  };

  var getNextSharedRace = function() {
    var shared = [];
    grouped(races.filter(function(r) { return r.date >= today; })).forEach(function(race) {
      var ids = groupOf(race).ids;
      var re = entries.filter(function(e) { return ids.includes(e.race_id); });
      var meIn = re.some(function(e) { return e.user_id === userId; });
      var friends = re.filter(function(e) { return followingIds.includes(e.user_id); }).map(function(e) { return profiles.find(function(p) { return p.id === e.user_id; }); }).filter(Boolean);
      if (meIn && friends.length > 0) shared.push({ race: races.find(function(x) { return x.id === re.find(function(e) { return e.user_id === userId; }).race_id; }), friends: friends, days: daysUntil(race.date) });
    });
    shared.sort(function(a, b) { return a.days - b.days; });
    return shared[0] || null;
  };

  var iS = input;
  var lS = { fontFamily: FONT, fontSize: 12, fontWeight: 500, color: T2, marginBottom: 6, display: "block" };
  var sT = { ...eyebrow, marginBottom: 14 };
  var pill = function(active, green) { return { fontFamily: FONT, fontSize: 13, fontWeight: 600, padding: "8px 17px", borderRadius: 20, border: "1px solid " + (green && !active ? "#fff" : EDGE), background: green && !active ? "#fff" : "rgba(255,255,255,0.07)", color: green && !active ? INK : T1, cursor: "pointer", whiteSpace: "nowrap" }; };
  var selS = { ...iS, appearance: "none", WebkitAppearance: "none", backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23FFFFFF' fill-opacity='0.7' d='M6 8L1 3h10z'/%3E%3C/svg%3E\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 14px center", paddingRight: 36 };

  // Små byggeklosser på profilen
  var act = { ...pill(false, false), fontSize: 13, padding: "8px 14px" };
  var menuRow = { display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", fontFamily: FONT, fontSize: 15, fontWeight: 500, color: T1, background: "none", border: "none", padding: "16px 0", cursor: "pointer", textAlign: "left" };
  var chevron = function(open, side) { return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: T2, flexShrink: 0, transition: "transform .2s", transform: side ? "rotate(-90deg)" : open ? "rotate(180deg)" : "none" }}><path d="M3 6l5 5 5-5" /></svg>; };
  var dots = function(entry, race) { var open = openEntry === entry.id; return <button aria-label={"Valg for " + race.name.trim()} aria-expanded={open} onClick={function(e) { e.stopPropagation(); setOpenEntry(open ? null : entry.id); }} style={{ width: 36, height: 36, borderRadius: 18, border: "none", background: open ? "rgba(255,255,255,0.14)" : "none", color: T2, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 0, marginRight: -8 }}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><circle cx="3.5" cy="9" r="1.6" /><circle cx="9" cy="9" r="1.6" /><circle cx="14.5" cy="9" r="1.6" /></svg></button>; };

  var Av = function({ p, size, fontSize: fs }) {
    size = size || 36; fs = fs || 13;
    return <div style={{ width: size, height: size, borderRadius: "50%", background: colorFor(p.id), color: "#fff", fontSize: fs, fontFamily: FONT, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{getInitials(p.first_name, p.last_name)}</div>;
  };

  var AvStack = function({ participants, max }) {
    max = max || 3;
    return (
      <div style={{ display: "flex", alignItems: "center" }}>
        {participants.slice(0, max).map(function(p, i) {
          return <div key={p.id} style={{ width: 26, height: 26, borderRadius: "50%", background: colorFor(p.id), color: "#fff", fontSize: 10, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", marginLeft: i > 0 ? -4 : 0, border: "2px solid #3B393D", fontFamily: FONT }}>{getInitials(p.first_name, p.last_name)}</div>;
        })}
        {participants.length > max && <span style={{ fontSize: 11, fontWeight: 500, color: T3, marginLeft: 4 }}>+{participants.length - max}</span>}
      </div>
    );
  };

  var gCard = glass;

  var TP = function({ h, m, s, onH, onM, onS, label }) {
    label = label || "Målsetning (valgfritt)";
    return (
      <div>
        <label style={lS}>{label}</label>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}><select value={h} onChange={function(e) { onH(Number(e.target.value)); }} style={{ ...selS, fontSize: 14, padding: "11px 16px 11px 9px", backgroundPosition: "right 5px center" }}>{Array.from({ length: 7 }, function(_, i) { return <option key={i} value={i}>{i} t</option>; })}</select></div>
          <div style={{ flex: 1 }}><select value={m} onChange={function(e) { onM(Number(e.target.value)); }} style={{ ...selS, fontSize: 14, padding: "11px 16px 11px 9px", backgroundPosition: "right 5px center" }}>{Array.from({ length: 60 }, function(_, i) { return <option key={i} value={i}>{String(i).padStart(2, "0")} min</option>; })}</select></div>
          <div style={{ flex: 1 }}><select value={s} onChange={function(e) { onS(Number(e.target.value)); }} style={{ ...selS, fontSize: 14, padding: "11px 16px 11px 9px", backgroundPosition: "right 5px center" }}>{Array.from({ length: 60 }, function(_, i) { return <option key={i} value={i}>{String(i).padStart(2, "0")} sek</option>; })}</select></div>
        </div>
      </div>
    );
  };

  var share = function(title, text, url) {
    url = url || "https://www.startlista.no";
    if (navigator.share) { navigator.share({ title: title, text: text, url: url }).catch(function() {}); return; }
    navigator.clipboard.writeText(text + " " + url).then(function() { toast("Kopiert! Lim det inn i en melding.", 3000); }, function() { toast("Kunne ikke kopiere. Del lenken startlista.no"); });
  };
  var shareSite = function() { share("startlista", "Bli med på startlista, så ser vi hverandres løp:"); };
  // Løpene mine slik de skal stå på delebildene
  var shareItems = myEntries.map(function(e) {
    var r = races.find(function(x) { return x.id === e.race_id; });
    if (!r) return null;
    var dist = entryDistance(r, e);
    return { id: r.id, date: r.date, dateText: formatDate(r.date), name: r.name.trim(), location: raceLocation(r), distance: isStafett(r.name) && e.goal ? e.goal : dist, goal: isStafett(r.name) ? "" : e.goal || "", result: e.result || "", pace: isStafett(r.name) ? "" : paceOf(e.result, dist) };
  }).filter(Boolean);
  var canShare = shareItems.some(function(x) { return x.date >= today || (x.result && x.result !== "DNS" && x.result !== "DNF"); });
  var shareOne = shareId && shareItems.find(function(x) { return x.id === shareId; });
  var signupOf = function(race) { return (groupOf(race).races.find(function(x) { return x.signup; }) || {}); };
  // Er bare noen av distansene utsolgt, sies det hvilke, så ikke hele løpet ser fullt ut
  var soldOutOnly = function(race) {
    var all = groupOf(race).races, full = all.filter(function(x) { return x.signup === "sold_out"; });
    if (!full.length || full.length === all.length) return "";
    return full.map(function(x) { return displayDistance(x.distance); }).join(", ") + " er utsolgt";
  };
  // «Åpen» blir fort utdatert, så det vises bare en stund etter at det ble sjekket. Utsolgt og stengt står.
  var signupText = function(race) {
    var x = signupOf(race);
    if (!x.signup || race.date < today) return "";
    if (soldOutOnly(race)) return soldOutOnly(race);
    if (x.signup === "sold_out") return "Utsolgt";
    if (x.signup === "closed") return "Påmeldingen er stengt";
    return x.signup_checked && daysUntil(x.signup_checked) > -45 ? "Påmeldingen er åpen" : "";
  };
  var soldOutNote = function(race) { var t = signupText(race); return t === "Utsolgt" ? "Utsolgt hos arrangøren" : t === "Påmeldingen er stengt" ? t : ""; };
  // Forslag jeg har fått, samlet per løp. Har jeg alt lagt til løpet, er det ingenting å svare på.
  var incoming = [];
  invites.filter(function(x) { return x.to_user === userId; }).forEach(function(x) {
    var race = races.find(function(q) { return q.id === x.race_id; }), who = profiles.find(function(p) { return p.id === x.from_user; });
    if (!race || !who || race.date < today) return;
    var g = groupOf(race);
    if (myEntries.some(function(e) { return g.ids.includes(e.race_id); })) return;
    var same = incoming.find(function(q) { return q.group === g.id; });
    if (!same) { incoming.push({ group: g.id, race: race, ids: [x.id], from: [who] }); return; }
    same.ids.push(x.id);
    if (!same.from.some(function(p) { return p.id === who.id; })) same.from.push(who);
  });
  // De man følger, nevnes først. Løp flere har invitert til, ligger øverst.
  incoming.forEach(function(x) { x.from.sort(function(a, b) { return followingIds.includes(b.id) - followingIds.includes(a.id); }); x.known = followingIds.includes(x.from[0].id); });
  incoming.sort(function(a, b) { return b.known - a.known || b.from.length - a.from.length || a.race.date.localeCompare(b.race.date); });
  var inviteCard = function(x, first, open) {
    return <InviteCard key={x.group} first={first} from={x.from} title={x.race.name.trim()} line={[formatDate(x.race.date), displayDistance(x.race.distance), raceLocation(x.race)].filter(Boolean).join(" · ")} soldOut={soldOutNote(x.race)} Avatar={Av} busy={answering} onOpen={open ? function() { setInboxOpen(false); openRace(x.race.id); } : null} onAnswer={function(yes) { answerInvite(x, yes); }} />;
  };
  var shareRace = function(race) {
    var past = race.date < today, going = myEntries.some(function(e) { return groupOf(race).ids.includes(e.race_id); }), when = race.name.trim() + " " + formatDate(race.date);
    if (!past && !seen.current.sent) saveSeen({ sent: true });
    share(race.name.trim(), past ? race.name.trim() + ", " + formatDate(race.date) + ". Se hvem som løp:" : going ? "Jeg skal løpe " + when + ". Blir du med?" : "Skal du løpe " + when + "? Se hvem andre som skal dit:", raceUrl(race.id, past ? null : code));
  };
  var ShareRace = function({ race }) {
    return <button onClick={function() { if (race.date < today) shareRace(race); else setInviteFor(race.id); }} style={{ fontFamily: FONT, ...secondary, fontSize: 13, padding: "9px 20px" }}><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "-2px", marginRight: 7 }}><path d="M12 15V4m0 0L8 8m4-4l4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" /></svg>{race.date < today ? "Send til noen" : "Inviter en venn"}</button>;
  };

  var followButton = function(p) {
    var isFollowing = followingIds.includes(p.id);
    // Det er ingenting å følge på en privat konto, men man skal kunne slutte å følge.
    if (p.is_private && !isFollowing) return null;
    return <button onClick={function(e) { e.stopPropagation(); toggleFollow(p.id); }} aria-label={(isFollowing ? "Slutt å følge " : "Følg ") + fullName(p)} style={{ ...pill(isFollowing, true), ...(isFollowing ? { background: "transparent", border: "1px solid #fff" } : {}), flexShrink: 0 }}>{isFollowing ? "Følger" : "Følg"}</button>;
  };
  var oneLine = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
  var personRow = function(p, line, white) {
    return (
      <div key={p.id} style={{ padding: white ? "9px 14px" : "12px 0", borderBottom: "1px solid " + LINE, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div onClick={function() { openProfile(p); }} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}>
          {Av({ p: p, size: white ? 30 : 36, fontSize: white ? 11 : 13 })}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14, letterSpacing: "-0.2px", ...oneLine }}>{fullName(p)}{p.id === userId && <span style={{ fontWeight: 400, color: T2 }}> (deg)</span>}</div>
            <div style={{ fontSize: 12, color: T2, ...oneLine }}>{line === undefined || p.is_private ? personLine(p) : line}</div>
          </div>
        </div>
        {p.id !== userId && followButton(p)}
      </div>
    );
  };
  var knownRow = function(k, onPick, pad) {
    return (
      <div key={"k" + k.id} onClick={onPick} style={{ padding: pad, borderBottom: "1px solid " + LINE, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 14 }}>{k.name}</div><div style={{ fontSize: 11, color: T2 }}>{[k.location, raceTypeLabel(k.type)].filter(Boolean).join(" · ")}</div></div>
        <span style={{ fontSize: 12, fontWeight: 600, color: ACCENT, whiteSpace: "nowrap" }}>+ Sett dato</span>
      </div>
    );
  };

  var searchDropdown = function() {
    var q = globalSearch.trim();
    if (!q) return null;
    var mu = findPeople(q);
    var mr = grouped(findRaces(q));
    var mk = findKnown(q);
    var head = { padding: "10px 14px 6px", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: T2 };
    var more = { padding: "11px 14px", fontSize: 13, color: ACCENT, cursor: "pointer", fontWeight: 600 };
    return (
      <div style={{ position: "absolute", top: "100%", left: 0, right: 0, ...solidGlass, borderRadius: 18, zIndex: 50, marginTop: 6, maxHeight: 420, overflowY: "auto" }}>
        {!mu.length && !mr.length && !mk.length && <div style={{ fontSize: 13, color: T2, padding: "14px 14px 4px" }}>Ingen treff på «{q}»</div>}
        {mu.length > 0 && <div>
          <div style={head}>Løpere</div>
          {mu.slice(0, 5).map(function(p) { return personRow(p, p.city || "", true); })}
          {mu.length > 5 && <div onClick={function() { goPeople(q); }} style={more}>Se alle {mu.length} løpere →</div>}
        </div>}
        {mr.length > 0 && <div>
          <div style={head}>Løp</div>
          {mr.slice(0, 8).map(function(race) { return <div key={race.id} onClick={function() { openRace(race.id); }} style={{ padding: "10px 14px", cursor: "pointer", borderBottom: "1px solid " + LINE, opacity: race.date < today ? 0.6 : 1 }}><div style={{ fontWeight: 600, fontSize: 14 }}>{race.name}</div><div style={{ fontSize: 11, color: T2 }}>{raceLocation(race)} · {distanceText(groupOf(race))} · {formatDate(race.date)}</div></div>; })}
        </div>}
        {mk.length > 0 && <div>
          <div style={head}>Kjente løp uten dato ennå</div>
          {mk.map(function(k) { return knownRow(k, function() { openAddRace(k.name); pickKnownRace(k); }, "10px 14px"); })}
        </div>}
        <div onClick={function() { openAddRace(q); }} style={more}>Finner du ikke løpet? Legg det til →</div>
      </div>
    );
  };

  // Et glasskort med overskrift og valgfri merkelapp til høyre
  var panel = function(title, badge, body, cls, extra, onOpen) {
    return (
      <section key={title} className={"panel " + (cls || "")} onClick={onOpen} style={{ ...glass, borderRadius: 22, padding: "18px 20px", boxSizing: "border-box", minWidth: 0, ...extra }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 26, marginBottom: 8 }}>
          <h2 style={eyebrow}>{title}</h2>
          {badge && <span style={{ fontSize: 11, fontWeight: 500, color: T1, border: "1px solid " + EDGE, borderRadius: 12, padding: "4px 10px", whiteSpace: "nowrap" }}>{badge}</span>}
        </div>
        {body}
      </section>
    );
  };
  var MONTHS = ["jan","feb","mar","apr","mai","jun","jul","aug","sep","okt","nov","des"];
  // Datoen først, så listen kan leses som en terminliste
  var raceRow = function(race, right, sub, last) {
    var d = race.date.split("-");
    return (
      <div key={race.id} className="race-item" onClick={function() { openRace(race.id); }} style={{ padding: "11px 0", borderBottom: last ? "none" : "1px solid " + LINE, cursor: "pointer", display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 34, flexShrink: 0, textAlign: "center" }}>
          <div style={{ ...bigNumber, fontSize: 23 }}>{Number(d[2])}</div>
          <div style={{ fontSize: 11, color: T2, marginTop: 2 }}>{MONTHS[Number(d[1]) - 1]}</div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 15, letterSpacing: "-0.2px", ...oneLine }}>{race.name}</div>
          <div style={{ fontSize: 12, color: T2, marginTop: 2, ...oneLine }}>{(signupText(race) === "Utsolgt" ? "Utsolgt · " : "") + (sub || [raceLocation(race), groupOf(race).distances.length > 1 ? distanceText(groupOf(race)) : displayDistance(race.distance), inOut(race), Number(d[0]) !== new Date().getFullYear() ? d[0] : ""].filter(Boolean).join(" · "))}</div>
        </div>
        {right}
      </div>
    );
  };
  var countLabel = function(n) { return <span style={{ flexShrink: 0, textAlign: "right" }}><span style={{ ...bigNumber, fontSize: 21 }}>{n}</span><span style={{ fontSize: 11, color: T2, marginLeft: 4 }}>påmeldt</span></span>; };
  // Alle på løpet, uansett distanse. Hver løper telles én gang.
  var entriesOf = function(raceId) { var ids = groupOf({ id: raceId }).ids, seen = []; return entries.filter(function(e) { return ids.includes(e.race_id) && !seen.includes(e.user_id) && seen.push(e.user_id); }); };
  var friendsIn = function(raceId) { return entriesOf(raceId).filter(function(e) { return e.user_id === userId || followingIds.includes(e.user_id); }).map(function(e) { return profiles.find(function(p) { return p.id === e.user_id; }); }).filter(Boolean); };
  var countdownPanel = function(race, title, goal, ps, note, cls) {
    var days = daysUntil(race.date);
    return (
      <section className={"panel " + (cls || "")} onClick={function() { openRace(race.id); }} style={{ ...glass, borderRadius: 22, padding: "18px 20px 20px", cursor: "pointer", boxSizing: "border-box", minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 26 }}>
          <h2 style={eyebrow}>{title}</h2>
          <span style={{ fontSize: 11, fontWeight: 500, border: "1px solid " + EDGE, borderRadius: 12, padding: "4px 10px", whiteSpace: "nowrap" }}>{displayDistance(race.distance)}</span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, margin: "20px 0 18px" }}>
          <span className="hero-count" style={{ ...bigNumber, fontSize: 84, marginLeft: -4 }}>{days}</span>
          <span style={{ fontSize: 17, fontWeight: 500 }}>{days === 1 ? "dag" : "dager"}</span>
        </div>
        <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.3px" }}>{race.name}</div>
        <div style={{ fontSize: 13, color: T2, marginTop: 4 }}>{[formatDate(race.date), raceLocation(race), goal ? (isStafett(race.name) ? goal : "mål " + goal) : ""].filter(Boolean).join(" · ")}</div>
        {(note || (ps && ps.length > 0)) && <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 16, paddingTop: 14, borderTop: "1px solid " + LINE }}>{ps && ps.length > 0 && <AvStack participants={ps} max={5} />}<span style={{ fontSize: 12, color: T2 }}>{note}</span></div>}
      </section>
    );
  };
  // Løp per måned de neste tolv månedene
  var seasonPanel = function(cls) {
    var mine = racesOf(userId).filter(function(x) { return x.date >= today; });
    if (!mine.length) return null;
    var now = new Date();
    var cols = Array.from({ length: 12 }, function(_, i) {
      var d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      var key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      return { m: MONTHS[d.getMonth()], n: mine.filter(function(x) { return x.date.startsWith(key); }).length };
    });
    var max = Math.max.apply(null, cols.map(function(c) { return c.n; }).concat([1]));
    return panel("Din sesong", <button onClick={function(e) { e.stopPropagation(); openProfile(profile); }} style={{ font: "inherit", color: T1, background: "none", border: "none", padding: 0, cursor: "pointer" }}>Se løpene dine ›</button>, (
      <div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}><span style={{ ...bigNumber, fontSize: 44 }}>{mine.length}</span><span style={{ fontSize: 14, fontWeight: 500 }}>{mine.length === 1 ? "planlagt løp" : "planlagte løp"}</span></div>
        <div style={{ fontSize: 12, color: T2, marginTop: 20 }}>Antall løp per måned</div>
        <div role="img" aria-label={"Løp per måned: " + cols.filter(function(c) { return c.n; }).map(function(c) { return c.m + " " + c.n; }).join(", ")} style={{ display: "flex", gap: 4, alignItems: "flex-end", marginTop: 10 }}>
          {cols.map(function(c, i) {
            return (
              <div key={i} style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
                {c.n > 0 && <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 5 }}>{c.n}</div>}
                <div style={{ height: c.n ? Math.max(20, 72 * c.n / max) : 3, margin: "0 2px", borderRadius: c.n ? 6 : 2, background: c.n ? (i === cols.findIndex(function(x) { return x.n; }) ? ACCENT : "#fff") : "rgba(255,255,255,0.2)" }} />
                <div style={{ fontSize: 10, marginTop: 7, color: c.n ? T1 : T3, fontWeight: c.n ? 600 : 400 }}>{c.m}</div>
              </div>
            );
          })}
        </div>
      </div>
    ), cls, { cursor: "pointer" }, function() { openProfile(profile); });
  };

  var hero = getHeroRace();
  var nextShared = getNextSharedRace();


  return (
    <div className="app" style={{ minHeight: "100vh", fontFamily: FONT, color: T1 }}>
      <Backdrop />
      <style>{`
        @keyframes slideIn{from{transform:translateY(8px)}to{transform:none}}
        .page{max-width:640px;margin:0 auto;padding:0 16px;animation:slideIn .3s cubic-bezier(.22,1,.36,1)}
        .top{max-width:640px;margin:0 auto;padding:calc(14px + env(safe-area-inset-top)) 20px 0}
        .nav{position:fixed;z-index:100;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));display:flex;gap:2px;padding:6px;border-radius:26px;width:min(calc(100% - 32px),400px);box-sizing:border-box}
        .tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px 7px;border-radius:20px;border:none;cursor:pointer;font-size:11px;font-weight:600;transition:background .2s,color .2s}
        .cols,.col{display:flex;flex-direction:column;gap:14px} .col{display:contents}
        .o1{order:1}.o2{order:2}.o3{order:3}.o4{order:4}.o5{order:5}.o6{order:6}.o7{order:7}.o8{order:8}.o9{order:9}
        .foot{padding-bottom:calc(118px + env(safe-area-inset-bottom)) !important}
        .panel>.race-item:last-child,.runner:last-child{border-bottom:none !important}
        .carousel-arrows{display:none}
        button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid ${ACCENT};outline-offset:2px}
        button{font-family:inherit}
        ::placeholder{color:rgba(255,255,255,.6);opacity:1} option{background:#29282C;color:#fff}
        @media(hover:hover){.race-item:hover{background:rgba(255,255,255,.04)}}
        @media(min-width:960px){
          .page,.top{padding-left:0;padding-right:0;max-width:720px}
          .page.wide,.top.wide{max-width:min(1080px,calc(100% - 220px))}
          .nav{left:24px;top:50%;bottom:auto;transform:translateY(-50%);flex-direction:column;width:84px;gap:6px;padding:8px}
          .tab{padding:12px 2px 10px;flex:none}
          .cols{flex-direction:row;align-items:flex-start;gap:16px} .col{display:flex;flex:1 1 0;min-width:0;gap:16px}
          .foot{padding-bottom:36px !important}
        }
        @media(prefers-reduced-motion:reduce){.page{animation:none}}
      `}</style>
      <header className={"top" + (view === "races" ? " wide" : "")}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 38 }}>
          <button onClick={goRaces} style={{ fontFamily: FONT, fontWeight: 700, fontSize: 18, letterSpacing: "-0.5px", color: T1, background: "none", border: "none", padding: 0, cursor: "pointer" }}>startlista</button>
          {(view === "race" || (view === "profile" && selectedProfile && selectedProfile.id !== userId)) && <button onClick={goBack} style={pill(false, false)}>‹ Tilbake</button>}
        </div>
      </header>
      {inviteFor && (function() {
        var race = races.find(function(x) { return x.id === inviteFor; });
        if (!race) return null;
        // Har jeg valgt distanse selv, er det den jeg foreslår
        var g = groupOf(race), own = myEntries.find(function(e) { return g.ids.includes(e.race_id); });
        if (own) race = races.find(function(x) { return x.id === own.race_id; }) || race;
        var known = people.filter(function(p) { return followingIds.includes(p.id) && !p.is_private; }).sort(function(a, b) { return fullName(a).localeCompare(fullName(b), "nb"); });
        var extra = getPeopleSuggestions().map(function(x) { return x.profile; }).filter(function(p) { return !known.some(function(k) { return k.id === p.id; }); }).slice(0, 8);
        var goingIds = entriesOf(race.id).map(function(e) { return e.user_id; });
        return <InviteRace heading={askWho ? "Hvem skal du løpe med?" : undefined} closeText={askWho ? "Ikke nå" : null} me={profile} title={race.name.trim()} line={[formatDate(race.date), displayDistance(race.distance), raceLocation(race)].filter(Boolean).join(" · ")} soldOut={soldOutNote(race)} suggested={known.concat(extra).sort(function(a, b) { return goingIds.includes(a.id) - goingIds.includes(b.id); })} find={findPeople}
          going={goingIds} invited={invites.filter(function(x) { return x.from_user === userId && g.ids.includes(x.race_id); }).map(function(x) { return x.to_user; })}
          Avatar={Av} onSend={function(ids) { return sendInvites(race, ids); }} onUndo={function(id) { return undoInvite(g.ids, id); }} onShare={function() { shareRace(race); }} onClose={function() { setInviteFor(null); setAskWho(false); }} />;
      })()}
      {inboxOpen && incoming.length > 0 && <InviteInbox known={incoming.filter(function(x) { return x.known; })} others={incoming.filter(function(x) { return !x.known; })} card={function(x, first) { return inviteCard(x, first, true); }} busy={answering} onClear={function() { clearInvites(incoming.filter(function(x) { return !x.known; })); }} onClose={function() { setInboxOpen(false); }} />}
      {nextAfter && !shareOne && (function() {
        var mine = racesOf(userId).filter(function(r) { return r.date >= today; }).sort(function(a, b) { return a.date.localeCompare(b.date); })[0];
        return <NextRace done={nextAfter.race} next={mine ? "Neste på lista di er " + mine.name.trim() + ", om " + daysUntil(mine.date) + (daysUntil(mine.date) === 1 ? " dag." : " dager.") : ""} suggestions={alsoFor(nextAfter.race)} lineOf={alsoLine} onAdd={addOrOpen} onOpen={function(r) { openRace(r.id); }}
          onSearch={function() { setNextAfter(null); openAddRace(); }} onShare={nextAfter.finished ? function() { setShareId(nextAfter.race.id); setNextAfter(null); } : null} onClose={function() { setNextAfter(null); }} />;
      })()}
      {added && !inviteFor && !nextAfter && <AddedRace race={added.race} items={added.items} lineOf={alsoLine} onAdd={addOrOpen} onOpen={function(r) { openRace(r.id); }} onClose={function() { setAdded(null); }} />}
      {shareOne && <ShareOne name={fullName(profile)} item={shareOne} today={today} onClose={function() { setShareId(null); }} />}
      <nav className="nav" aria-label="Hovedmeny" style={{ ...glass, background: "rgba(30,29,32,0.74)", boxShadow: "0 12px 40px rgba(6,5,7,0.5)" }}>
        {[{ label: "Løp", v: "races", action: goRaces, d: "M5 21V4m0 1c4-2.5 7 2.5 14 0v9c-7 2.5-10-2.5-14 0" }, { label: "Oversikt", v: "feed", action: goFeed, d: "M4 6.5h16v13H4zM4 10.5h16M8.500 4v4M15.500 4v4" }, { label: "Løpere", v: "people", action: function() { goPeople(); }, d: "M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c.4-3.600 3-5.500 6.500-5.500s6.100 1.900 6.500 5.500M16 5a3.300 3.300 0 0 1 0 6.200M18 14.900c2 .8 3.200 2.500 3.500 5.100" }, { label: "Profil", v: "myprofile", action: function() { openProfile(profile); }, d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.6-4 3.500-6 7.500-6s6.900 2 7.500 6" }].map(function(tab) {
          var isA = view === tab.v || (tab.v === "myprofile" && view === "profile" && selectedProfile && selectedProfile.id === userId);
          return <button key={tab.v} className="tab" aria-current={isA ? "page" : undefined} onClick={tab.action} style={{ fontFamily: FONT, color: isA ? INK : T1, background: isA ? "#fff" : "transparent" }}><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={tab.d} /></svg>{tab.label}</button>;
        })}
      </nav>

      <main key={fadeKey} className={"page" + (view === "races" ? " wide" : "")} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} onClick={clearSearch}>
        {/* ═══ LØP ═══ */}
        {view === "races" && (function() {
          var ahead = grouped(races.filter(function(x) { return x.date >= today; }));
          var hasRaces = myEntries.some(function(e) { return races.some(function(x) { return x.id === e.race_id && x.date >= today; }); });
          var showHero = hero && !hero.isPopular;
          var heroGoal = showHero && hero.isOwn ? (myEntries.find(function(e) { return e.race_id === hero.race.id; }) || {}).goal : "";
          var heroFriends = showHero ? friendsIn(hero.race.id).filter(function(p) { return p.id !== userId; }) : [];
          var others = function(id) { return friendsIn(id).filter(function(p) { return p.id !== userId; }); };
          // Løp andre har lagt til: først dem du følger, etter dato. Så resten, med flest løpere først.
          var runnersIn = function(id) {
            var ps = entriesOf(id).filter(function(e) { return e.user_id !== userId; }).map(function(e) { return profiles.find(function(p) { return p.id === e.user_id; }); }).filter(Boolean);
            return ps.sort(function(a, b) { return followingIds.includes(b.id) - followingIds.includes(a.id); });
          };
          // Denne uken eller helgen. Skjer det ingenting, vises det neste på lista.
          var sunday = localDay(new Date(new Date().setDate(new Date().getDate() + (7 - (new Date().getDay() || 7)))));
          var saturday = localDay(new Date(new Date().setDate(new Date().getDate() + (6 - (new Date().getDay() || 7)))));
          var thisWeek = ahead.filter(function(x) { return x.date <= sunday; });
          var nextUp = ahead.filter(function(x) { return x.date > sunday; });
          var week = thisWeek.length ? thisWeek : nextUp.filter(function(x) { return daysFrom(nextUp[0].date, x.date) <= 1; });
          var weekTitle = !thisWeek.length ? "Neste på lista" : thisWeek[0].date >= saturday ? "Denne helgen" : "Denne uken";
          var weekShown = weekAll ? week : week.slice(0, 4);
          var inWeek = function(x) { return week.some(function(y) { return y.id === x.id; }); };
          var withOthers = ahead.filter(function(x) { return !(showHero && sameRace(x, hero.race)) && !inWeek(x); }).map(function(x) { return { race: x, people: runnersIn(x.id) }; }).filter(function(x) { return x.people.length; });
          var byFollowed = withOthers.filter(function(x) { return followingIds.includes(x.people[0].id); });
          var byRest = withOthers.filter(function(x) { return !byFollowed.includes(x); }).sort(function(a, b) { return b.people.length - a.people.length || a.race.date.localeCompare(b.race.date); });
          // De med flest løpere plukkes ut, men vises i datorekkefølge
          var othersShown = (showAllRaces ? [byFollowed, byRest] : [byFollowed.slice(0, 5), byRest.slice(0, Math.max(3, 6 - byFollowed.length))]).map(function(l) { return l.slice().sort(function(a, b) { return a.race.date.localeCompare(b.race.date); }); });
          var othersRow = function(x, i, l) {
            var add = <button onClick={function(e) { e.stopPropagation(); if (groupOf(x.race).distances.length > 1) openRace(x.race.id); else addRaceToMyList(x.race.id); }} aria-label={"Legg til " + x.race.name} style={{ ...pill(false, true), flexShrink: 0 }}>Legg til</button>;
            return raceRow(x.race, hasRaces ? <AvStack participants={x.people} /> : add, nameList(x.people), i === l.length - 1);
          };
          var knownPeople = getPeopleSuggestions().slice(0, 3);
          var top = popularIds.map(function(id) { return profiles.find(function(p) { return p.id === id; }); }).filter(Boolean);
          var again = racesAgain({ userId: userId, today: today, races: races, entries: entries, groupOf: groupOf, hidden: againHidden.concat(incoming.map(function(x) { return x.group; })) });
          // Det ene forsiden spør om i dette besøket. Bestemmes én gang, så ingenting nytt dukker opp mens man er der.
          // Fylke er frivillig, og spørres om til man har svart eller hoppet over
          var knownFylke = FYLKER.includes(profile.city), askFylke = !knownFylke && !fylkeLater && !seen.current.fylkeNo;
          if (!slot.current) {
            var ownAhead = racesOf(userId).filter(function(r) { return r.date >= today; }).sort(function(a, b) { return a.date.localeCompare(b.date); });
            var near = popularNear({ city: knownFylke ? profile.city : "", userId: userId, today: today, races: races, entries: entries, profiles: profiles, groupOf: groupOf, max: 6 }).filter(function(x) { return !again.some(function(a) { return a.id === x.group.id; }); });
            var lacking = missingResult({ userId: userId, today: today, races: races, entries: entries, seen: seen.current, skip: function(r) { return isMeet(r) || isStafett(r.name); } });
            var busy = !!lacking || incoming.length > 0 || askFylke;
            var nudge = busy ? null : pickNudge({ seen: seen.current, today: today, ahead: ownAhead, sent: !!seen.current.sent || invites.some(function(x) { return x.from_user === userId; }), near: knownFylke ? near.slice(0, 3) : [],
              again: runTogetherAgain({ userId: userId, today: today, races: races, entries: entries, profiles: profiles, follows: followingIds, invites: invites, groupOf: groupOf }) });
            slot.current = { result: lacking, nudge: nudge, near: near, home: !busy && !nudge && ownAhead.length > 0 && askHome(seen.current, today) && canInstall() };
          }
          var asked = slotGone ? {} : slot.current;
          if (asked.nudge && asked.nudge.kind === "again") again = again.filter(function(x) { return x.id !== asked.nudge.group.id; });
          var nearNow = slot.current.near.filter(function(x) { return !myEntries.some(function(e) { return x.group.ids.includes(e.race_id); }); });
          var picked = again.filter(function(x) { return againPicked.includes(x.id); });
          var againIds = again.map(function(x) { return x.id; });
          var sug = getRaceSuggestions().filter(function(x) { var g = groupOf(x.race).id; return !againIds.includes(g) && !incoming.some(function(q) { return q.group === g; }) && !othersShown.some(function(l) { return l.some(function(q) { return q.race.id === g; }); }); });
          var filtering = typeFilter || monthFilter || kmFilter;
          var allAhead = ahead.filter(function(x) { return !(showHero && sameRace(x, hero.race)); });
          var upcoming = filtering ? allAhead : allAhead.filter(function(x) { return !inWeek(x); });
          var monthsAhead = allAhead.map(function(x) { return x.date.slice(0, 7); }).filter(function(m, i, l) { return l.indexOf(m) === i; });
          var FULL = ["Januar","Februar","Mars","April","Mai","Juni","Juli","August","September","Oktober","November","Desember"];
          var kmGroup = DISTANCE_GROUPS.find(function(g) { return g[0] === kmFilter; });
          var types = RACE_TYPES.filter(function(t) { return allAhead.some(function(x) { return x.type === t[0]; }); });
          var matching = upcoming.filter(function(x) { return (!typeFilter || x.type === typeFilter) && (!monthFilter || x.date.startsWith(monthFilter)) && (!kmGroup || groupOf(x).distances.some(function(d) { var k = distanceKm(d.label); return k && kmGroup[2](k); })); });
          var filterS = function(on) { return { ...selS, width: "auto", flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, padding: "9px 34px 9px 15px", borderRadius: 20, border: "1px solid " + (on ? ACCENT : EDGE), backgroundColor: on ? ACCENT_SOFT : "rgba(255,255,255,0.07)" }; };
          // «Hva er ditt første løp i 2027?» fra midten av november til ut april, når man ikke har løpt noe det året
          var nowDate = new Date(), askYear = today.slice(5) >= "11-15" ? nowDate.getFullYear() + 1 : nowDate.getMonth() < 4 ? nowDate.getFullYear() : null;
          var firstQ = askYear && !racesOf(userId).some(function(r) { return r.date.startsWith(String(askYear)); }) ? "første løp i " + askYear + "?" : "neste løp?";
          var focusSearch = function(e) { if (e) e.stopPropagation(); window.scrollTo({ top: 0, behavior: "smooth" }); var el = document.getElementById("main-search"); if (el) el.focus({ preventScroll: true }); };
          var lineNear = function(x) { return [raceLocation(x.race), distanceText(x.group)].filter(Boolean).join(" · "); };
          var other = matching.slice(0, aheadLimit);
          var more = function(label, fn) { return <div style={{ paddingTop: 12 }}><button onClick={fn} style={pill(false, false)}>{label}</button></div>; };
          var dateLine = new Date().toLocaleDateString("nb-NO", { weekday: "long", day: "numeric", month: "long" });
          return (
            <div style={{ paddingBottom: 20 }}>
              <div style={{ padding: "30px 4px 22px" }}>
                <div style={{ fontSize: 13, color: T2, marginBottom: 8 }}>{hasRaces ? dateLine.charAt(0).toUpperCase() + dateLine.slice(1) : myEntries.length || followingIds.length ? "Hei, " + profile.first_name : "Velkommen til startlista"}</div>
                <h1 style={{ fontSize: "clamp(29px, 8.2vw, 42px)", fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.12, margin: 0, textWrap: "balance" }}>
                  {hasRaces ? <>Hei, {profile.first_name}</> : <>Hva er <span style={{ color: T3 }}>ditt {firstQ}</span></>}
                </h1>
                <div style={{ fontSize: 13, color: T2, marginTop: 12 }}>{!hasRaces ? "Legg til et løp, og se hvem andre som skal dit." : !followingIds.length ? "Søk etter løpere du kjenner, og følg dem." : totalUsers + " løpere er med på startlista"}</div>
              </div>

              <div onClick={function(e) { e.stopPropagation(); }} style={{ position: "relative", zIndex: 60, marginBottom: 14 }}>
                <input id="main-search" type="text" aria-label="Søk etter løpere eller løp" placeholder="Søk etter løpere eller løp..." value={globalSearch} onChange={function(e) { setGlobalSearch(e.target.value); }} style={iS} />
                {searchDropdown()}
              </div>

              {incoming.length === 1 && incoming[0].known ? (
                <section style={inviteBox}>
                  <h2 style={{ ...eyebrow, padding: "8px 0 4px" }}>Invitasjon til deg</h2>
                  {inviteCard(incoming[0], true, true)}
                </section>
              ) : incoming.length > 0 && <InviteLine count={incoming.length} from={incoming.flatMap(function(x) { return x.from; }).filter(function(p, i, l) { return l.findIndex(function(q) { return q.id === p.id; }) === i; })} Avatar={Av} onOpen={function() { setInboxOpen(true); }} />}

              {asked.result && <HowDidItGo race={asked.result.race} when={formatDate(asked.result.race.date)} goal={asked.result.entry.goal}
                onSave={async function(t) { if (await saveResult(asked.result.entry.id, formatGoalTime(t.h, t.m, t.s))) setSlotGone(true); }}
                onDnf={async function() { if (await saveResult(asked.result.entry.id, "DNF")) setSlotGone(true); }}
                onSkip={function() { saveSeen({ result: (seen.current.result || []).concat(asked.result.entry.id).slice(-60) }); setSlotGone(true); }} />}

              {asked.nudge && (function() {
                var n = asked.nudge, r = n.race, left = r ? daysUntil(r.date) : 0, inDays = left === 0 ? "i dag" : left === 1 ? "i morgen" : "om " + left + " dager";
                var ask = function() { nudgeDone(true); shareRace(r); };
                if (n.kind === "again") return <AgainTogether race={n.race || n.group.main} names={n.people.map(function(id) { var p = profiles.find(function(q) { return q.id === id; }); return p ? p.first_name : ""; }).filter(Boolean)} year={n.year} going={n.going} busy={nudging} onYes={function() { againTogether(n); }} onNo={function() { nudgeDone(false); }} />;
                if (n.kind === "near") return nearNow.length > 0 && <Ask eyebrow="Populært i området ditt" title="Noe for deg?" onClose={function() { nudgeDone(false); }}><div style={{ marginTop: 8 }}>{nearNow.slice(0, 3).map(function(x, i) { return <MiniRace key={x.group.id} race={x.race} first={!i} line={lineNear(x)} onAdd={function() { saveSeen(answered(seen.current, true)); addOrOpen(x); }} onOpen={function() { openRace(x.race.id); }} />; })}</div></Ask>;
                return <Ask eyebrow={n.kind === "who" ? "Hvem skal du løpe med?" : left + " dager igjen"} title={r.name.trim()} onClose={function() { nudgeDone(false); }}
                  text={n.kind === "who" ? "Du skal løpe " + inDays + ". Send lenken til noen du kjenner, så ser dere hverandre på lista." : "Vil du ha med noen? Send lenken, så ser dere hverandre på lista."}>
                  <Buttons yes={navigator.share ? "Send til en venn" : "Kopier lenken"} onYes={ask} no="Ikke nå" onNo={function() { nudgeDone(false); }} />
                </Ask>;
              })()}

              {askFylke && (
                <Ask eyebrow="Fullfør profilen" title="Hvor løper du?" text="Velg fylke, så ser du løp og løpere i nærheten. Fylket vises på profilen din.">
                  <select aria-label="Fylke" value="" disabled={fylkeSaving} onChange={function(e) { saveFylke(e.target.value); }} style={{ ...selS, marginTop: 16, opacity: fylkeSaving ? 0.6 : 1 }}><option value="">{fylkeSaving ? "Lagrer..." : "Velg fylke"}</option>{FYLKER.map(function(f) { return <option key={f} value={f}>{f}</option>; })}</select>
                  <button onClick={function() { saveSeen({ fylkeNo: true }); setFylkeLater(true); }} style={{ fontFamily: FONT, fontSize: 14, color: T2, background: "none", border: "none", padding: "14px 0 0", cursor: "pointer" }}>Hopp over</button>
                </Ask>
              )}

              {asked.home && <HomeScreenCard onNo={function() { saveSeen({ homeNo: true }); setSlotGone(true); }} onDone={function() { saveSeen({ homeDone: true }); setSlotGone(true); }} />}

              {!hasRaces && nearNow.length > 0 && (
                <Ask eyebrow={knownFylke ? "Populært i området ditt" : "Populært på startlista"} title="Velg et løp, så er du i gang">
                  <div style={{ marginTop: 8 }}>{nearNow.slice(0, 4).map(function(x, i) { return <MiniRace key={x.group.id} race={x.race} first={!i} line={lineNear(x)} onAdd={function() { addOrOpen(x); }} onOpen={function() { openRace(x.race.id); }} />; })}</div>
                  <div style={{ paddingTop: 12, borderTop: "1px solid " + LINE }}><button onClick={focusSearch} style={pill(false, false)}>Søk etter et annet løp</button></div>
                </Ask>
              )}

              {again.length > 0 && (
                <section style={{ ...glass, borderRadius: 22, padding: "14px 20px 18px", marginBottom: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h2 style={eyebrow}>{again.length === 1 ? "Skal du løpe dette igjen?" : "Skal du løpe disse igjen?"}</h2>
                    <button aria-label="Skjul løpene du hadde sist" onClick={function() { hideAgain(again); }} style={{ fontSize: 14, color: T2, background: "none", border: "none", cursor: "pointer", padding: 8, marginRight: -8 }}>✕</button>
                  </div>
                  <div style={{ fontSize: 13, color: T2, lineHeight: 1.45, margin: "2px 0 6px" }}>{again.length === 1 ? "Fra lista di sist. Den nye datoen er klar." : "Fra lista di sist. De nye datoene er klare."}</div>
                  {(againAll ? again : again.slice(0, 5)).map(function(x) {
                    return (
                      <div key={x.id} style={{ borderTop: "1px solid " + LINE }}>
                        <Tick on={againPicked.includes(x.id)} onChange={function() { setAgainPicked(function(prev) { return prev.includes(x.id) ? prev.filter(function(id) { return id !== x.id; }) : prev.concat(x.id); }); }}>
                          <span style={{ display: "block", fontWeight: 600, fontSize: 15, letterSpacing: "-0.2px", ...oneLine }}>{x.race.name}</span>
                          <span style={{ display: "block", fontSize: 12, color: T2, marginTop: 2, ...oneLine }}>{formatDate(x.race.date) + " · " + displayDistance(x.race.distance)}</span>
                        </Tick>
                      </div>
                    );
                  })}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 12, borderTop: "1px solid " + LINE }}>
                    <button disabled={!picked.length || againSaving} onClick={function() { addPicked(picked); }} style={{ ...pill(false, picked.length > 0), cursor: picked.length ? "pointer" : "default" }}>{againSaving ? "Legger til..." : picked.length ? "Legg til " + picked.length + " løp" : "Velg løp"}</button>
                    {again.length > 5 && !againAll && <button onClick={function() { setAgainAll(true); }} style={pill(false, false)}>Vis alle ({again.length})</button>}
                  </div>
                </section>
              )}

              {sinceLast && sinceLast.length > 0 && (
                <section style={{ ...glass, borderRadius: 22, padding: "14px 20px 8px", marginBottom: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h2 style={eyebrow}>Nytt siden sist</h2>
                    <button aria-label="Skjul nytt siden sist" onClick={function() { setSinceLast(null); }} style={{ fontSize: 14, color: T2, background: "none", border: "none", cursor: "pointer", padding: 8, marginRight: -8 }}>✕</button>
                  </div>
                  {sinceLast.map(function(item, i) {
                    var who = item.who && profiles.find(function(p) { return p.id === item.who; });
                    return (
                      <button key={i} onClick={function() {
                        if (item.race) openRace(item.race);
                        else if (item.profile && who) openProfile(who);
                        else { goPeople(); setPeopleFylke(item.city); }
                      }} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", padding: "10px 0", background: "none", border: "none", borderTop: i ? "1px solid " + LINE : "none", color: T1, cursor: "pointer" }}>
                        {who ? Av({ p: who, size: 30, fontSize: 11 }) : <span style={{ width: 30, height: 30, borderRadius: "50%", background: ACCENT_SOFT, color: ACCENT, fontSize: 12, fontWeight: 600, display: "grid", placeItems: "center", flexShrink: 0 }}>+{item.count}</span>}
                        <span style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.4, color: T2 }}>{item.parts.map(function(x, k) { return x[1] ? <span key={k} style={{ color: T1, fontWeight: 600 }}>{x[0]}</span> : x[0]; })}</span>
                        <span aria-hidden="true" style={{ color: T3 }}>›</span>
                      </button>
                    );
                  })}
                </section>
              )}

              <div className="cols">
                <div className="col">
                  {showHero && countdownPanel(hero.race, hero.isOwn ? "Neste løp" : "Neste blant dem du følger", heroGoal, heroFriends, entriesOf(hero.race.id).length + " påmeldt" + (heroFriends.length ? " · " + heroFriends.length + " du følger" : ""), "o1")}
                  {week.length > 0 && panel(weekTitle, null, <div>
                    {weekShown.map(function(x, i) { var ps = runnersIn(x.id); return raceRow(x, ps.length ? <AvStack participants={ps} /> : null, null, i === weekShown.length - 1); })}
                    {week.length > weekShown.length && more("Vis alle (" + week.length + ")", function() { setWeekAll(true); })}
                  </div>, "o2")}
                  {withOthers.length > 0 && panel("Dette skal andre løpe", null, <div>
                    {byFollowed.length > 0 && <div style={{ fontSize: 13, fontWeight: 600, margin: "2px 0 4px" }}>Dem du følger</div>}
                    {othersShown[0].map(othersRow)}
                    {byRest.length > 0 && byFollowed.length > 0 && <div style={{ fontSize: 13, fontWeight: 600, margin: "18px 0 4px" }}>Andre på startlista</div>}
                    {othersShown[1].map(othersRow)}
                    {!showAllRaces && withOthers.length > othersShown[0].length + othersShown[1].length && more("Se alle (" + withOthers.length + ")", function() { setShowAllRaces(true); })}
                  </div>, "o3")}
                  {allAhead.length > 0 && panel("Kommende løp", null, <div>
                    {types.length > 1 && <TypeChips types={types} value={typeFilter} onChange={function(v) { setTypeFilter(v); setAheadLimit(6); }} />}
                    {(allAhead.length > 6 || filtering) && <div style={{ display: "flex", gap: 8, margin: "2px 0 8px" }}>
                      <select aria-label="Måned" value={monthFilter} onChange={function(e) { setMonthFilter(e.target.value); setAheadLimit(6); }} style={filterS(monthFilter)}><option value="">Alle måneder</option>{monthsAhead.map(function(m) { return <option key={m} value={m}>{FULL[Number(m.slice(5)) - 1] + (m.slice(0, 4) !== today.slice(0, 4) ? " " + m.slice(0, 4) : "")}</option>; })}</select>
                      <select aria-label="Distanse" value={kmFilter} onChange={function(e) { setKmFilter(e.target.value); setAheadLimit(6); }} style={filterS(kmFilter)}><option value="">Alle distanser</option>{DISTANCE_GROUPS.map(function(g) { return <option key={g[0]} value={g[0]}>{g[1]}</option>; })}</select>
                    </div>}
                    {other.map(function(x, i) { return raceRow(x, friendsIn(x.id).length ? <AvStack participants={friendsIn(x.id)} /> : null, null, i === other.length - 1); })}
                    {!other.length && <div style={{ fontSize: 14, color: T2, padding: "12px 0" }}>Ingen løp passer med det du har valgt.</div>}
                    <div style={{ paddingTop: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {filtering && <button onClick={function() { setTypeFilter(""); setMonthFilter(""); setKmFilter(""); setAheadLimit(6); }} style={pill(false, false)}>Nullstill</button>}
                      {matching.length > aheadLimit && <button onClick={function() { setAheadLimit(aheadLimit + 20); }} style={pill(false, false)}>Vis flere ({matching.length - aheadLimit})</button>}
                      <button onClick={focusSearch} style={pill(false, false)}>Søk etter løp</button>
                    </div>
                  </div>, "o5")}
                  {sug.length > 0 && panel("Forslag til løp", null, <div>{sug.map(function(x, i) {
                    var right = !hasRaces ? <button onClick={function(e) { e.stopPropagation(); addRaceToMyList(x.race.id); }} aria-label={"Legg til " + x.race.name} style={{ ...pill(false, true), flexShrink: 0 }}>Legg til</button> : x.total > 0 ? countLabel(x.total) : <span aria-hidden="true" style={{ color: T3 }}>›</span>;
                    return raceRow(x.race, right, displayDistance(x.race.distance) + " · " + suggestionReason(x), i === sug.length - 1);
                  })}</div>, showHero || withOthers.length || week.length ? "o8" : "o1")}
                </div>
                <div className="col">
                  {seasonPanel("o4")}
                  {knownPeople.length > 0 && panel("Løpere du kanskje kjenner", null, <div>{knownPeople.map(function(x) { return personRow(x.profile, x.reason); })}{more("Finn flere løpere", function() { goPeople(); })}</div>, "o6")}
                  {top.length >= 3 && panel("Mest fulgt", null, <div>
                    {(showAllTopRunners ? top : top.slice(0, 3)).map(function(p) { return personRow(p, p.city || ""); })}
                    {top.length > 3 && !showAllTopRunners && more("Se alle (" + top.length + ")", function() { setShowAllTopRunners(true); })}
                  </div>, "o7")}
                </div>
              </div>
              <div style={{ textAlign: "center", marginTop: 26 }}><button onClick={shareSite} style={secondary}>Inviter en løpevenn</button></div>
            </div>
          );
        })()}

        {/* ═══ OVERSIKT ═══ */}
        {view === "feed" && (function() {
          var list = grouped(races.filter(function(x) { return x.date >= today && friendsIn(x.id).length > 0; }));
          var months = [];
          list.forEach(function(x) { var k = x.date.slice(0, 7); if (!months.includes(k)) months.push(k); });
          var full = ["Januar","Februar","Mars","April","Mai","Juni","Juli","August","September","Oktober","November","Desember"];
          return (
            <div style={{ paddingBottom: 20 }}>
              <h1 style={{ fontSize: "clamp(29px, 8.2vw, 38px)", fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.12, margin: 0, padding: "30px 4px 22px" }}>{list.length ? <>{list.length} løp <span style={{ color: T3 }}>i vente.</span></> : <>Ingen planer <span style={{ color: T3 }}>ennå.</span></>}</h1>
              <div onClick={function(e) { e.stopPropagation(); }} style={{ position: "relative", zIndex: 60, marginBottom: 14 }}>
                <input id="main-search" type="text" aria-label="Søk etter løpere eller løp" placeholder="Søk etter løpere eller løp..." value={globalSearch} onChange={function(e) { setGlobalSearch(e.target.value); }} style={iS} />
                {searchDropdown()}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {nextShared && countdownPanel(nextShared.race, "Neste sammen", "", nextShared.friends, "Du og " + fullName(nextShared.friends[0]) + (nextShared.friends.length > 1 ? " +" + (nextShared.friends.length - 1) : ""))}
                {!list.length && <div style={{ ...glass, borderRadius: 22, padding: "26px 22px" }}><div style={{ fontSize: 15, color: T2, lineHeight: 1.6 }}>Følg løpere for å se planene deres her, eller legg til egne løp.</div><div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}><button onClick={function() { goPeople(); }} style={primary}>Finn løpere</button><button onClick={function() { openAddRace(); }} style={secondary}>Legg til løp</button></div></div>}
                {months.map(function(k) {
                  var inMonth = list.filter(function(x) { return x.date.startsWith(k); });
                  return panel(full[Number(k.slice(5)) - 1] + " " + k.slice(0, 4), inMonth.length + " løp", <div>{inMonth.map(function(x, i) {
                    return (
                      <div key={x.id} style={{ borderBottom: i === inMonth.length - 1 ? "none" : "1px solid " + LINE, paddingBottom: 8 }}>
                        {raceRow(x, <span aria-hidden="true" style={{ color: T3 }}>›</span>, null, true)}
                        <div style={{ paddingLeft: 48 }}>{friendsIn(x.id).map(function(p) {
                          var theirs = entries.filter(function(e) { return groupOf(x).ids.includes(e.race_id) && e.user_id === p.id; });
                          var goal = [groupOf(x).distances.length > 1 ? theirs.map(function(e) { return displayDistance(races.find(function(r) { return r.id === e.race_id; }).distance); }).join(" og ") : "", theirs.map(function(e) { return e.goal; }).filter(Boolean).join(" og ")].filter(Boolean).join(" · ");
                          return <div key={p.id} style={{ padding: "4px 0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}><span onClick={function() { openProfile(p); }} style={{ fontSize: 13, color: T2, cursor: "pointer" }}>{p.id === userId ? "Du" : fullName(p)}</span>{goal && <span style={{ fontSize: 12, fontWeight: 500, color: ACCENT }}>{goal}</span>}</div>;
                        })}</div>
                      </div>
                    );
                  })}</div>);
                })}
              </div>
            </div>
          );
        })()}

        {/* ═══ LØPERE ═══ */}
        {view === "people" && (function() {
          var q = peopleQuery.trim();
          var active = q || peopleFylke;
          var hits = (q ? findPeople(q) : openPeople.slice().sort(function(a, b) { return fullName(a).localeCompare(fullName(b), "nb"); })).filter(function(p) { return !peopleFylke || p.city === peopleFylke; });
          var sug = active ? [] : getPeopleSuggestions();
          return (
            <div style={{ paddingBottom: 20 }}>
              <div style={{ padding: "30px 4px 22px" }}>
                <h1 style={{ fontSize: "clamp(29px, 8.2vw, 38px)", fontWeight: 500, letterSpacing: "-0.035em", lineHeight: 1.12, margin: 0 }}>Finn <span style={{ color: T3 }}>løpere.</span></h1>
                <div style={{ fontSize: 13, color: T2, marginTop: 10 }}>Følg dem du kjenner, og se hvilke løp de planlegger.</div>
              </div>
              <input type="search" aria-label="Søk etter løpere" placeholder="Søk på navn..." value={peopleQuery} onChange={function(e) { setPeopleQuery(e.target.value); setPeopleLimit(20); }} style={{ ...iS, marginBottom: 10 }} />
              <select aria-label="Fylke" value={peopleFylke} onChange={function(e) { setPeopleFylke(e.target.value); setPeopleLimit(20); }} style={{ ...selS, marginBottom: 14 }}>
                <option value="">Alle fylker</option>
                {FYLKER.map(function(f) { return <option key={f} value={f}>{f}{f === profile.city ? " (ditt fylke)" : ""}</option>; })}
              </select>
              {sug.length > 0 && (
                panel("Foreslått for deg", null, <div>{sug.map(function(x) { return personRow(x.profile, x.reason); })}</div>, "", { marginBottom: 14 })
              )}
              <section className="panel" style={{ ...glass, borderRadius: 22, padding: "18px 20px" }}>
              <h2 style={{ ...sT, marginBottom: 6 }}>{active ? hits.length + (hits.length === 1 ? " løper" : " løpere") : "Alle løpere"}</h2>
              {hits.length === 0 && (
                <div style={{ textAlign: "center", padding: "28px 0" }}>
                  <div style={{ fontSize: 14, color: T2, lineHeight: 1.6, marginBottom: 16 }}>Fant ingen løpere{q ? " med «" + q + "»" : ""}{peopleFylke ? " i " + peopleFylke : ""}.<br />Kjenner du noen som burde vært her?</div>
                  <button onClick={shareSite} style={{ ...pill(false, true), fontSize: 13, padding: "9px 24px" }}>Inviter en løpevenn</button>
                </div>
              )}
              {hits.slice(0, peopleLimit).map(function(p) { return personRow(p); })}
              {hits.length > peopleLimit && <div style={{ textAlign: "center", paddingTop: 16 }}><button onClick={function() { setPeopleLimit(function(n) { return n + 30; }); }} style={{ ...pill(false, false), fontSize: 13 }}>Vis flere ({hits.length - peopleLimit} til)</button></div>}
              </section>
            </div>
          );
        })()}

        {/* ═══ PROFILE ═══ */}
        {view === "profile" && selectedProfile && (function() { var hidden = selectedProfile.is_private && selectedProfile.id !== userId; return (
          <div style={{ padding: "28px 0 20px" }}>
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
                <Av p={selectedProfile} size={52} fontSize={18} />
                <div>
                  <div style={{ fontSize: 27, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.15 }}>{fullName(selectedProfile)}</div>
                  <div style={{ fontSize: 13, color: T2, marginTop: 2 }}>{[selectedProfile.city, !selectedProfile.is_private && selectedProfile.updated_at ? "sist endret " + formatEdited(selectedProfile.updated_at) : ""].filter(Boolean).join(" · ")}</div>
                  {selectedProfile.id === userId && <div style={{ fontSize: 11, color: T3, marginTop: 4 }}>{profile.is_private ? "Kontoen din er privat. Andre kan søke deg opp, men ser bare navn og fylke." : "Andre innloggede kan se løpene dine."} <button onClick={function() { setShowSettings(true); setTimeout(function() { var el = document.getElementById("private-setting"); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }, 100); }} style={{ font: "inherit", color: T1, background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 2 }}>Endre</button></div>}
                </div>
              </div>

              {/* Stats boxes */}
              <div  style={{ display: hidden ? "none" : "flex", gap: 10, marginBottom: 18 }}>
                <div style={{ flex: 1, ...gCard, borderRadius: 18, padding: "16px 10px 13px", textAlign: "center" }}>
                  <div style={{ ...bigNumber, fontSize: 34, color: ACCENT }}>{entries.filter(function(e) { return e.user_id === selectedProfile.id && races.find(function(r) { return r.id === e.race_id; }) && races.find(function(r) { return r.id === e.race_id; }).date >= today; }).length}</div>
                  <div style={{ fontSize: 11, color: T2, marginTop: 2 }}>planlagte</div>
                </div>
                <div style={{ flex: 1, ...gCard, borderRadius: 18, padding: "16px 10px 13px", textAlign: "center" }}>
                  <div style={{ ...bigNumber, fontSize: 34, color: T1 }}>{entries.filter(function(e) { return e.user_id === selectedProfile.id && races.find(function(r) { return r.id === e.race_id; }) && races.find(function(r) { return r.id === e.race_id; }).date < today; }).length}</div>
                  <div style={{ fontSize: 11, color: T2, marginTop: 2 }}>gjennomført</div>
                </div>
                {selectedProfile.id === userId && (
                  <div onClick={function() { setShowFollowing(!showFollowing); }} style={{ flex: 1, ...gCard, ...(showFollowing ? { background: "#fff" } : {}), borderRadius: 18, padding: "16px 10px 13px", textAlign: "center", cursor: "pointer" }}>
                    <div style={{ ...bigNumber, fontSize: 34, color: showFollowing ? INK : T1 }}>{followingIds.length}</div>
                    <div style={{ fontSize: 11, color: showFollowing ? "rgba(27,27,31,0.68)" : T2, marginTop: 2 }}>følger</div>
                  </div>
                )}
              </div>

              {/* Following list - shown when følger box is tapped */}
              {selectedProfile.id === userId && showFollowing && (
                <div style={{ ...gCard, borderRadius: 22, padding: "8px 20px", marginBottom: 18 }}>
                  {followingIds.length === 0 ? (
                    <div style={{ fontSize: 13, color: T2, padding: "8px 0" }}>Du følger ingen ennå. <span onClick={function() { goPeople(); }} style={{ color: ACCENT, fontWeight: 600, cursor: "pointer" }}>Finn løpere →</span></div>
                  ) : (
                    profiles.filter(function(p) { return followingIds.includes(p.id); }).map(function(p) {
                      return (
                        <div key={p.id} style={{ padding: "12px 0", borderBottom: "1px solid " + LINE, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div onClick={function() { openProfile(p); }} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 12 }}>
                            <Av p={p} size={32} fontSize={11} />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 14, letterSpacing: "-0.2px" }}>{fullName(p)}</div>
                              <div style={{ fontSize: 11, color: T2 }}>{p.city}</div>
                            </div>
                          </div>
                          {followButton(p)}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {selectedProfile.id !== userId && followButton(selectedProfile)}
              {selectedProfile.id === userId && (
                <div style={{ display: "flex", gap: 10, position: "relative", zIndex: 1 }}>
                  <button onClick={function() { setShowShare(false); openAddRace(); }} style={{ ...primary, flex: 1, fontSize: 14, padding: "12px 0" }}>+ Legg til løp</button>
                  {canShare ? <button aria-expanded={showShare} onClick={function() { setShowAddRace(false); setShowShare(!showShare); }} style={{ ...secondary, flex: 1, fontSize: 14, padding: "12px 0" }}>{showShare ? "Lukk deling" : "Del sesongen"}</button>
                    : <button onClick={shareSite} style={{ ...secondary, flex: 1, fontSize: 14, padding: "12px 0" }}>Inviter en venn</button>}
                </div>
              )}
            </div>

            {selectedProfile.id === userId && showShare && !showAddRace && <ShareSeason userId={userId} name={fullName(profile)} isPrivate={!!profile.is_private} items={shareItems} today={today} toast={toast} onInvite={shareSite} />}

            {hidden && (
              <div style={{ ...gCard, borderRadius: 22, padding: "24px 22px", display: "flex", alignItems: "center", gap: 16 }}>
                <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><path d="M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8 11V8a4 4 0 0 1 8 0v3" /></svg>
                <div><div style={{ fontSize: 15, fontWeight: 600 }}>Denne kontoen er privat</div><div style={{ fontSize: 13, color: T2, marginTop: 3, lineHeight: 1.45 }}>{selectedProfile.first_name} har valgt å ikke vise løpene sine.</div></div>
              </div>
            )}

            {/* Countdown */}
            {(function() {
              var next = racesOf(selectedProfile.id).filter(function(x) { return x.date >= today; }).sort(function(a, b) { return a.date.localeCompare(b.date); })[0];
              if (!next) return null;
              var entry = entries.find(function(e) { return e.user_id === selectedProfile.id && e.race_id === next.id; });
              return <div style={{ marginBottom: 14 }}>{countdownPanel(next, "Neste løp", entry && entry.goal, null, null)}</div>;
            })()}

            {/* Add race panel */}
            {showAddRace && selectedProfile.id === userId && (
              <div id="add-race-panel" style={{ ...gCard, borderRadius: 22, padding: 20, marginBottom: 14, scrollMarginTop: 16 }}>
                {!manualMode && !selectedExisting && (
                  <div>
                    <input type="text" placeholder="Søk etter løp..." value={searchQuery} onChange={function(e) { setSearchQuery(e.target.value); }} style={iS} autoFocus />
                    {searchQuery.length > 0 && (
                      <div style={{ marginTop: 8 }}>
                        {filteredRaces.length === 0 && findKnown(searchQuery).length === 0 && <div style={{ fontSize: 13, color: T2, padding: "8px 0" }}>Ingen treff. Du kan legge det til selv under.</div>}
                        {filteredRaces.map(function(race) {
                          var grp = groupOf(race), already = myEntries.some(function(e) { return grp.ids.includes(e.race_id); });
                          return <div key={race.id} onClick={function() { if (!already) { setSelectedExisting(race); setDistPicked(grp.distances.length < 2); } }} style={{ padding: "12px 0", borderBottom: "1px solid " + LINE, cursor: already ? "default" : "pointer", opacity: already ? 0.35 : 1 }}><div style={{ fontWeight: 600, fontSize: 14 }}>{race.name} {already && <span style={{ fontWeight: 400, fontSize: 11, color: T3 }}>(allerede lagt til)</span>}</div><div style={{ fontSize: 11, color: T2 }}>{raceLocation(race)} · {distanceText(grp)} · {formatDate(race.date)}</div></div>;
                        })}
                        {findKnown(searchQuery).length > 0 && <div style={{ fontSize: 11, fontWeight: 600, color: T2, padding: "14px 0 2px" }}>Kjente løp uten dato ennå</div>}
                        {findKnown(searchQuery).map(function(k) { return knownRow(k, function() { pickKnownRace(k); }, "12px 0"); })}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                      <button onClick={function() { setNewRace({ ...EMPTY_RACE, name: searchQuery }); setManualMode(true); }} style={{ ...pill(false, false) }}>Finner du ikke løpet? Legg det til</button>
                      <button onClick={function() { setShowAddRace(false); setSearchQuery(""); }} style={pill(false, false)}>Avbryt</button>
                    </div>
                  </div>
                )}
                {selectedExisting && (
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{selectedExisting.name}</div>
                    <div style={{ fontSize: 12, color: T2, marginBottom: 14 }}>{[raceLocation(selectedExisting), groupOf(selectedExisting).distances.length > 1 ? "" : displayDistance(selectedExisting.distance), formatDate(selectedExisting.date)].filter(Boolean).join(" · ")}</div>
                    {!isMeet(selectedExisting) && <div style={{ marginBottom: 16 }}>
                      <label style={lS}>Distanse</label>
                      <div role="group" aria-label="Distanse" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {groupOf(selectedExisting).distances.map(function(d) { return <Chip key={d.label} on={distPicked && d.ids.includes(selectedExisting.id)} onClick={function() { setSelectedExisting(d.race); setDistPicked(true); }}>{displayDistance(d.label)}</Chip>; })}
                        <Chip on={false} onClick={function() { var m = groupOf(selectedExisting).main; setSelectedExisting(null); setManualMode(true); setNewRace({ ...EMPTY_RACE, name: m.name, location: m.location || "", date: m.date, country: m.country || "", type: m.type || "vei", website: m.website || "", indoor: !!m.indoor }); }}>Annen</Chip>
                      </div>
                    </div>}
                    {isMeet(selectedExisting) ? <div style={{ fontSize: 13, color: T2 }}>Du velger øvelser når stevnet er lagt til.</div> : <TP h={goalForExisting.h} m={goalForExisting.m} s={goalForExisting.s} onH={function(v) { setGoalForExisting({ ...goalForExisting, h: v }); }} onM={function(v) { setGoalForExisting({ ...goalForExisting, m: v }); }} onS={function(v) { setGoalForExisting({ ...goalForExisting, s: v }); }} />}
                    <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                      <button onClick={addExistingRace} disabled={!distPicked} style={{ ...pill(false, true), fontSize: 13, padding: "9px 24px", opacity: distPicked ? 1 : 0.4 }}>{distPicked ? "Legg til" : "Velg distanse"}</button>
                      <button onClick={function() { setSelectedExisting(null); setGoalForExisting({ h: 0, m: 0, s: 0 }); }} style={pill(false, false)}>Tilbake</button>
                    </div>
                  </div>
                )}
                {manualMode && (
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 18 }}>Legg til nytt løp</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                      <div>
                        <label style={lS}>Løpsnavn *</label>
                        <input type="text" placeholder="F.eks. Valencia Marathon" value={newRace.name} onChange={function(e) { setNewRace({ ...newRace, name: e.target.value }); }} style={iS} />
                        {getSuggestions(newRace.name).length > 0 && (
                          <div style={{ background: "rgba(255,255,255,0.06)", border: "1px solid " + LINE, borderRadius: 10, padding: "12px 14px", marginTop: 8 }}>
                            <div style={{ fontSize: 12, color: T2, marginBottom: 6 }}>Mente du?</div>
                            {getSuggestions(newRace.name).map(function(r) { return <div key={r.id} onClick={function() { setManualMode(false); setSelectedExisting(r); setDistPicked(groupOf(r).distances.length < 2); setNewRace(EMPTY_RACE); }} style={{ padding: "6px 0", cursor: "pointer", fontSize: 14 }}><span style={{ fontWeight: 600 }}>{r.name}</span><span style={{ fontSize: 12, color: T2 }}> — {raceLocation(r)} · {formatDate(r.date)}</span></div>; })}
                          </div>
                        )}
                        {(function() {
                          if (newRace.name.trim().length < 3) return null;
                          var hits = findKnown(newRace.name).filter(function(k) { return k.name !== newRace.name; }).slice(0, 3);
                          if (!hits.length) return null;
                          return (
                            <div style={{ border: "1px solid " + EDGE, borderRadius: 10, padding: "10px 14px", marginTop: 8 }}>
                              <div style={{ fontSize: 12, color: T2, marginBottom: 4 }}>Trykk for å fylle ut automatisk</div>
                              {hits.map(function(k) { return <div key={k.id} onClick={function() { pickKnownRace(k); }} style={{ padding: "7px 0", cursor: "pointer", fontSize: 14 }}><span style={{ fontWeight: 600 }}>{k.name}</span><span style={{ fontSize: 12, color: T2 }}>{k.location ? " · " + k.location : ""}</span></div>; })}
                            </div>
                          );
                        })()}
                      </div>
                      <div>
                        <label style={lS}>Type løp</label>
                        <select value={newRace.type} onChange={function(e) { setNewRace({ ...newRace, type: e.target.value, distance: "" }); }} style={selS}>{RACE_TYPES.map(function(t) { return <option key={t[0]} value={t[0]}>{t[1]}</option>; })}</select>
                        {newRace.type === "bane" && <div role="group" aria-label="Innendørs eller utendørs" style={{ display: "flex", gap: 8, marginTop: 10 }}>{[[true, "Innendørs"], [false, "Utendørs"]].map(function(o) { return <Chip key={o[1]} on={newRace.indoor === o[0]} onClick={function() { setNewRace({ ...newRace, indoor: o[0] }); }}>{o[1]}</Chip>; })}</div>}
                      </div>
                      <div style={{ display: "flex", gap: 10 }}>
                        <div style={{ flex: 1, minWidth: 0 }}><label style={lS}>Sted *</label><input type="text" placeholder="By" value={newRace.location} onChange={function(e) { setNewRace({ ...newRace, location: e.target.value }); }} style={iS} /></div>
                        <div style={{ flex: 1, minWidth: 0 }}><label style={lS}>Land</label><input type="text" placeholder="Land" value={newRace.country} onChange={function(e) { setNewRace({ ...newRace, country: e.target.value }); }} style={iS} /></div>
                      </div>
                      <div style={{ display: "flex", gap: 10 }}>
                        <div style={{ flex: 1, minWidth: 0 }}><label style={lS}>Dato *</label><input type="date" value={newRace.date} onChange={function(e) { setNewRace({ ...newRace, date: e.target.value }); }} style={{ ...iS, height: 50, minWidth: 0, maxWidth: "100%", display: "block", appearance: "none", WebkitAppearance: "none", textAlign: "left", colorScheme: "dark" }} /></div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <label style={lS}>Distanse *</label>
                          {(function() {
                            var choices = distanceChoices(newRace.type, knownRaces.find(function(k) { return k.name === newRace.name; }));
                            var listed = choices.includes(newRace.distance);
                            return (
                              <div>
                                <select value={listed ? newRace.distance : "annet"} onChange={function(e) { setNewRace({ ...newRace, distance: e.target.value === "annet" ? "" : e.target.value }); }} style={{ ...selS, height: 50 }}>
                                  <option value="annet">Annen</option>
                                  {choices.map(function(d) { return <option key={d} value={d}>{d}</option>; })}
                                </select>
                                {!listed && <input type="text" aria-label="Annen distanse" placeholder="F.eks. 15 km" value={newRace.distance} onChange={function(e) { setNewRace({ ...newRace, distance: e.target.value }); }} style={{ ...iS, marginTop: 8 }} />}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                      <div>
                        <label style={lS}>Nettside (valgfritt)</label>
                        <input type="url" inputMode="url" autoCapitalize="none" placeholder="www.eksempel.no" value={newRace.website} onChange={function(e) { setNewRace({ ...newRace, website: e.target.value }); }} style={iS} />
                      </div>
                      {newRace.distance === MEET ? <div style={{ fontSize: 13, color: T2 }}>Du velger øvelser når stevnet er lagt til.</div> : <TP h={newGoalH} m={newGoalM} s={newGoalS} onH={setNewGoalH} onM={setNewGoalM} onS={setNewGoalS} />}
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
                      <button onClick={addManualRace} disabled={savingRace || !newRace.name || !newRace.location || !newRace.date || !newRace.distance} style={{ ...pill(false, true), fontSize: 13, padding: "9px 24px", opacity: (!newRace.name || !newRace.location || !newRace.date || !newRace.distance) ? 0.35 : 1 }}>{savingRace ? "Lagrer..." : "Opprett og legg til"}</button>
                      <button onClick={function() { setManualMode(false); setNewRace(EMPTY_RACE); setNewGoalH(0); setNewGoalM(0); setNewGoalS(0); }} style={pill(false, false)}>Tilbake</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Planned races */}
            <div style={{ ...gCard, borderRadius: 22, padding: "18px 20px 8px", display: hidden ? "none" : "block" }}>
              <h2 style={{ ...sT, marginBottom: 6 }}>Planlagte løp</h2>
              {(function() {
                var planned = entries.filter(function(e) { return e.user_id === selectedProfile.id; }).filter(function(e) { var r = races.find(function(r) { return r.id === e.race_id; }); return r && r.date >= today; }).sort(function(a, b) { var ra = races.find(function(r) { return r.id === a.race_id; }); var rb = races.find(function(r) { return r.id === b.race_id; }); return ra.date.localeCompare(rb.date); });
                if (!planned.length) return selectedProfile.id === userId ? <div style={{ padding: "8px 0 14px" }}><div style={{ fontSize: 15, color: T2, marginBottom: 14 }}>Hva er ditt neste løp?</div><button onClick={function() { openAddRace(); }} style={{ ...pill(false, true), fontSize: 13, padding: "9px 24px" }}>+ Legg til løp</button></div> : <div style={{ fontSize: 13, color: T2, paddingBottom: 12 }}>Ingen planlagte løp ennå</div>;
                var isMe = selectedProfile.id === userId;
                return planned.map(function(entry, pi) {
                  var race = races.find(function(r) { return r.id === entry.race_id; });
                  if (!race) return null;
                  return (
                    <div key={entry.id} id={"entry-" + entry.id} style={{ padding: "16px 0", borderBottom: pi === planned.length - 1 ? "none" : "1px solid " + LINE }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div onClick={function() { openRace(race.id); }} style={{ cursor: "pointer" }}>
                          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 3, letterSpacing: "-0.2px" }}>{race.name}</div>
                          <div style={{ fontSize: 12, color: T2 }}>{raceLocation(race)} · {entryDistance(race, entry)} · {formatDate(race.date)}</div>
                          {isMe && isMeet(race) && !entry.event && <div style={{ fontSize: 12, color: ACCENT, marginTop: 3 }}>Velg øvelse ›</div>}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {editingGoalEntryId !== entry.id && entry.goal && <span onClick={function() { if (isMe) startEditGoal(entry); }} style={{ fontSize: 12, fontWeight: 500, color: ACCENT, background: ACCENT_SOFT, padding: "4px 10px", borderRadius: 12, cursor: isMe ? "pointer" : "default" }}>{entry.goal}</span>}
                          {editingGoalEntryId !== entry.id && !entry.goal && isMe && <span onClick={function() { startEditGoal(entry); }} style={{ fontSize: 11, color: T2, cursor: "pointer" }}>{isStafett(race.name) ? "+ velg etappe" : "+ mål"}</span>}
                          {isMe && editingGoalEntryId !== entry.id && dots(entry, race)}
                        </div>
                      </div>
                      {editingGoalEntryId === entry.id && isMe && (
                        <div style={{ marginTop: 10 }}>
                          {isStafett(race.name) ? (
                            <div>
                              <label style={lS}>Velg etappe</label>
                              <select value={entry.goal || ""} onChange={async function(e) { var val = e.target.value; var res = await supabase.from("entries").update({ goal: val }).eq("id", entry.id); if (res.error) { setAddRaceMsg("Kunne ikke lagre"); setTimeout(function() { setAddRaceMsg(""); }, 2500); } else { setEntries(function(prev) { return prev.map(function(en) { return en.id === entry.id ? { ...en, goal: val } : en; }); }); } setEditingGoalEntryId(null); }} style={selS}>
                                <option value="">Velg etappe</option>
                                {STAFETT_ETAPPER.map(function(et) { return <option key={et.nr} value={"Etappe " + et.nr}>Etappe {et.nr} — {et.dist} ({et.fra} → {et.til})</option>; })}
                              </select>
                              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                                <button onClick={function() { setEditingGoalEntryId(null); }} style={{ ...pill(false, false), padding: "5px 14px", fontSize: 11 }}>Avbryt</button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <TP h={editGoalH} m={editGoalM} s={editGoalS} onH={setEditGoalH} onM={setEditGoalM} onS={setEditGoalS} label="Endre målsetning" />
                              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                                <button onClick={function() { updateGoal(entry.id); }} style={{ ...pill(false, true), padding: "5px 14px", fontSize: 11 }}>Lagre</button>
                                <button onClick={function() { setEditingGoalEntryId(null); }} style={{ ...pill(false, false), padding: "5px 14px", fontSize: 11 }}>Avbryt</button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      {/* Toggle for allowing guesses — own profile only */}
                      {isMe && editingGoalEntryId !== entry.id && (openEntry === entry.id || editingGuessEntryId === entry.id) && (
                        <div style={{ marginTop: 14 }}>
                          <div onClick={function() { if (!entry.allow_guesses) { toggleAllowGuesses(entry.id, false); } else { toggleAllowGuesses(entry.id, true); } }} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                            <div style={{ width: 36, height: 20, borderRadius: 10, background: entry.allow_guesses ? ACCENT : "rgba(255,255,255,0.18)", transition: "background 0.2s", position: "relative" }}>
                              <div style={{ width: 16, height: 16, borderRadius: 8, background: "#fff", position: "absolute", top: 2, left: entry.allow_guesses ? 18 : 2, transition: "left 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.15)" }} />
                            </div>
                            <span style={{ fontSize: 13, color: T1 }}>La følgere gjette tiden</span>
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                            <button onClick={function() { startEditGoal(entry); }} style={act}>{isStafett(race.name) ? "Velg etappe" : entry.goal ? "Endre mål" : "Sett mål"}</button>
                            <button onClick={function() { setShareId(race.id); }} style={act}>Del nedtellingen</button>
                            <button onClick={function() { if (confirm("Fjerne " + race.name + " fra listen din?")) removeEntry(race.id); }} style={{ ...act, color: DANGER }}>Fjern</button>
                          </div>
                          {/* Edit guess options form */}
                          {editingGuessEntryId === entry.id && (
                            <div style={{ marginTop: 10, background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 12 }}>
                              <div style={{ fontSize: 12, fontWeight: 600, color: T2, marginBottom: 8 }}>Legg inn tidsalternativer (min. 2, maks 4)</div>
                              {guessOptionInputs.map(function(val, idx) {
                                return (
                                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                                    <span style={{ fontSize: 11, color: T2, width: 12 }}>{idx + 1}.</span>
                                    <input value={val} placeholder="f.eks. 3:15:00" onChange={function(e) { var copy = guessOptionInputs.slice(); copy[idx] = e.target.value; setGuessOptionInputs(copy); }} style={{ ...iS, flex: 1, margin: 0, padding: "6px 10px", fontSize: 13 }} />
                                    {idx >= 2 && (
                                      <span onClick={function() { var copy = guessOptionInputs.slice(); copy.splice(idx, 1); setGuessOptionInputs(copy); }} style={{ fontSize: 14, color: T3, cursor: "pointer", padding: "0 4px" }}>✕</span>
                                    )}
                                  </div>
                                );
                              })}
                              {guessOptionInputs.length < 4 && (
                                <div onClick={function() { setGuessOptionInputs(guessOptionInputs.concat([""])); }} style={{ fontSize: 11, color: ACCENT, cursor: "pointer", marginBottom: 8 }}>+ Legg til alternativ</div>
                              )}
                              <div style={{ display: "flex", gap: 8 }}>
                                <button onClick={function() { saveGuessOptions(entry.id); }} style={{ ...pill(false, true), padding: "5px 14px", fontSize: 11 }}>Lagre</button>
                                <button onClick={function() { setEditingGuessEntryId(null); }} style={{ ...pill(false, false), padding: "5px 14px", fontSize: 11 }}>Avbryt</button>
                              </div>
                            </div>
                          )}
                          {/* Show existing options + edit button for owner */}
                          {entry.allow_guesses && editingGuessEntryId !== entry.id && (function() {
                            var opts = guessOptions.filter(function(o) { return o.entry_id === entry.id; }).sort(function(a,b) { return a.sort_order - b.sort_order; });
                            if (opts.length === 0) return <div style={{ fontSize: 11, color: T3, marginTop: 6 }}>Ingen alternativer satt opp ennå</div>;
                            var entryGuesses = guesses.filter(function(g) { return g.entry_id === entry.id; });
                            var totalVotes = entryGuesses.length;
                            return (
                              <div style={{ marginTop: 8 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                  <span style={{ fontSize: 11, color: T2 }}>Gjett tiden · {totalVotes} stemme{totalVotes !== 1 ? "r" : ""}</span>
                                  {isMe && <span onClick={function() { setEditingGuessEntryId(entry.id); setGuessOptionInputs(opts.map(function(o) { return o.label; }).concat(opts.length < 2 ? ["",""] : [])); }} style={{ fontSize: 11, color: ACCENT, cursor: "pointer" }}>Rediger</span>}
                                </div>
                                {opts.map(function(opt) {
                                  var votes = entryGuesses.filter(function(g) { return g.option_id === opt.id; }).length;
                                  var pct = totalVotes > 0 ? Math.round(votes / totalVotes * 100) : 0;
                                  var myVote = entryGuesses.find(function(g) { return g.guesser_id === userId; });
                                  var isMyPick = myVote && myVote.option_id === opt.id;
                                  return (
                                    <div key={opt.id} onClick={function() { if (!isMe) submitVote(entry.id, opt.id); }} style={{ position: "relative", marginBottom: 4, borderRadius: 8, overflow: "hidden", cursor: isMe ? "default" : "pointer", border: isMyPick ? "1.5px solid " + ACCENT : "1px solid " + LINE }}>
                                      <div style={{ position: "absolute", top: 0, left: 0, bottom: 0, width: pct + "%", background: isMyPick ? "rgba(143,227,176,0.24)" : "rgba(255,255,255,0.09)", transition: "width 0.3s", borderRadius: 8 }} />
                                      <div style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 10px" }}>
                                        <span style={{ fontSize: 13, fontWeight: isMyPick ? 600 : 400, color: T2 }}>{opt.label}</span>
                                        <span style={{ fontSize: 11, color: T2, fontWeight: 500 }}>{pct}%</span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>

            {/* Completed with results */}
            {(function() {
              var completed = entries.filter(function(e) { return e.user_id === selectedProfile.id; }).filter(function(e) { var r = races.find(function(r) { return r.id === e.race_id; }); return r && r.date < today; }).sort(function(a, b) { var ra = races.find(function(r) { return r.id === a.race_id; }); var rb = races.find(function(r) { return r.id === b.race_id; }); return rb.date.localeCompare(ra.date); });
              if (!completed.length) return null;
              var isMe = selectedProfile.id === userId;
              return (
                <div style={{ ...gCard, borderRadius: 22, padding: "18px 20px 8px", marginTop: 14 }}>
                  <h2 style={{ ...sT, marginBottom: 4 }}>Tidligere sesonger</h2>
                  {completed.map(function(e) { return races.find(function(x) { return x.id === e.race_id; }).date.slice(0, 4); }).filter(function(y, i, l) { return l.indexOf(y) === i; }).map(function(year, yi, all) {
                  var inYear = completed.filter(function(e) { return races.find(function(x) { return x.id === e.race_id; }).date.startsWith(year); });
                  var key = selectedProfile.id + ":" + year, open = openYears.includes(key);
                  var missing = isMe ? inYear.filter(function(e) { return !e.result; }).length : 0;
                  return <div key={year} style={{ borderBottom: yi === all.length - 1 ? "none" : "1px solid " + LINE }}>
                  <button aria-expanded={open} onClick={function() { setOpenYears(open ? openYears.filter(function(k) { return k !== key; }) : openYears.concat(key)); }} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", fontFamily: FONT, color: T1, background: "none", border: "none", padding: "14px 0", cursor: "pointer", textAlign: "left" }}>
                    <span style={{ ...bigNumber, fontSize: 25 }}>{year}</span>
                    <span style={{ flex: 1, fontSize: 13, color: T2 }}>{inYear.length} løp{missing ? " · " + missing + " mangler sluttid" : ""}</span>
                    {chevron(open)}
                  </button>
                  {open && <div style={{ borderTop: "1px solid " + LINE }}>
                  {inYear.map(function(entry, ei) {
                    var race = races.find(function(r) { return r.id === entry.race_id; });
                    if (!race) return null;
                    return (
                      <div key={entry.id} style={{ padding: "14px 0", borderBottom: ei === inYear.length - 1 ? "none" : "1px solid " + LINE }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                          <div onClick={function() { openRace(race.id); }} style={{ cursor: "pointer", minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 3 }}>{race.name}</div>
                            <div style={{ fontSize: 12, color: T2 }}>{raceLocation(race)} · {entryDistance(race, entry)} · {formatDate(race.date)}</div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            {editingResultId !== entry.id && entry.result && (entry.result === "DNS" || entry.result === "DNF" ? <span style={{ fontSize: 12, fontWeight: 600, color: DANGER, background: "rgba(255,120,120,0.14)", padding: "4px 12px", borderRadius: 12 }}>{entry.result}</span> : <span style={{ fontSize: 13, fontWeight: 600, color: ACCENT, background: ACCENT_SOFT, padding: "4px 12px", borderRadius: 12 }}>{entry.result}</span>)}
                            {editingResultId !== entry.id && !entry.result && isMe && <span onClick={function() { startEditResult(entry); }} style={{ fontSize: 11, color: INK, background: "#fff", padding: "4px 12px", borderRadius: 12, cursor: "pointer", fontWeight: 500 }}>+ sluttid</span>}
                            {!isMe && !entry.result && <span style={{ fontSize: 11, color: T3 }}>✓</span>}
                            {isMe && editingResultId !== entry.id && entry.result && dots(entry, race)}
                          </div>
                        </div>
                        {editingResultId === entry.id && isMe && (
                          <div style={{ marginTop: 10 }}>
                            <TP h={resultH} m={resultM} s={resultS} onH={setResultH} onM={setResultM} onS={setResultS} label="Sluttid" />
                            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                              <button onClick={function() { updateResult(entry.id); }} style={{ ...pill(false, true), padding: "5px 14px", fontSize: 11 }}>Lagre</button>
                              <button onClick={function() { updateResult(entry.id, "DNS"); }} style={{ ...pill(false, false), padding: "5px 14px", fontSize: 11 }}>DNS</button>
                              <button onClick={function() { updateResult(entry.id, "DNF"); }} style={{ ...pill(false, false), padding: "5px 14px", fontSize: 11 }}>DNF</button>
                              <button onClick={function() { setEditingResultId(null); }} style={{ ...pill(false, false), padding: "5px 14px", fontSize: 11 }}>Avbryt</button>
                            </div>
                          </div>
                        )}
                        {isMe && editingResultId !== entry.id && entry.result && openEntry === entry.id && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                            <button onClick={function() { startEditResult(entry); }} style={act}>Endre sluttid</button>
                            {entry.result !== "DNS" && entry.result !== "DNF" && <button onClick={function() { setShareId(race.id); }} style={act}>Del resultatet</button>}
                            {editingReportId !== entry.id && <button onClick={function() { setEditingReportId(entry.id); setReportText(entry.report || ""); }} style={act}>{entry.report ? "Rediger rapport" : "Skriv løpsrapport"}</button>}
                          </div>
                        )}

                        {/* Race report */}
                        {entry.report && editingReportId !== entry.id && (
                          <div style={{ marginTop: 10, ...inner, borderRadius: 14, padding: "12px 14px" }}>
                            <div style={{ fontSize: 11, fontWeight: 600, color: T2, marginBottom: 4 }}>Løpsrapport</div>
                            <div style={{ fontSize: 13, color: T2, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{entry.report}</div>
                          </div>
                        )}
                        {isMe && editingReportId === entry.id && (
                          <div style={{ marginTop: 10 }}>
                            <textarea value={reportText} onChange={function(e) { setReportText(e.target.value); }} placeholder="Hvordan gikk løpet? Del opplevelsen din..." rows={4} style={{ ...iS, resize: "vertical", minHeight: 80, lineHeight: 1.5 }} autoFocus />
                            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                              <button onClick={function() { saveRaceReport(entry.id); }} disabled={!reportText.trim()} style={{ ...pill(false, true), padding: "5px 14px", fontSize: 11, opacity: reportText.trim() ? 1 : 0.4 }}>Lagre</button>
                              {entry.report && <button onClick={function() { deleteRaceReport(entry.id); }} style={{ fontFamily: FONT, fontSize: 11, padding: "5px 14px", borderRadius: 20, border: "1px solid " + DANGER, background: "transparent", color: DANGER, cursor: "pointer" }}>Slett</button>}
                              <button onClick={function() { setEditingReportId(null); setReportText(""); }} style={pill(false, false)}>Avbryt</button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  </div>}
                  </div>; })}
                </div>
              );
            })()}


            {/* Settings */}
            {selectedProfile.id === userId && (
              <div style={{ ...gCard, borderRadius: 22, padding: "4px 20px", marginTop: 14 }}>
                <button aria-expanded={showSettings} onClick={function() { setShowSettings(!showSettings); }} style={menuRow}><span>Innstillinger</span>{chevron(showSettings)}</button>
                {showSettings && (
                  <div style={{ padding: "8px 0 24px", display: "flex", flexDirection: "column", gap: 24 }}>
                    {settingsMessage && <div style={{ fontSize: 12, color: ACCENT, background: ACCENT_SOFT, padding: "10px 14px", borderRadius: 10 }}>{settingsMessage}</div>}
                    <div id="private-setting" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18 }}>
                      <div>
                        <div id="private-label" style={{ fontSize: 14, fontWeight: 600 }}>Privat konto</div>
                        <div style={{ fontSize: 13, color: T2, lineHeight: 1.45, marginTop: 3 }}>Du kan fortsatt søkes opp på navn, men ingen andre ser løpene, målene eller tidene dine. Det gjelder også dem som følger deg.</div>
                      </div>
                      <button role="switch" aria-checked={!!profile.is_private} aria-labelledby="private-label" onClick={togglePrivate} disabled={savingPrivacy} style={{ width: 50, height: 30, borderRadius: 15, border: "1px solid " + (profile.is_private ? ACCENT : EDGE), background: profile.is_private ? ACCENT : "rgba(255,255,255,0.12)", position: "relative", cursor: "pointer", flexShrink: 0, padding: 0, opacity: savingPrivacy ? 0.6 : 1, transition: "background .2s" }}><span style={{ position: "absolute", top: 3, left: profile.is_private ? 23 : 3, width: 22, height: 22, borderRadius: 11, background: "#fff", transition: "left .2s", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} /></button>
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: T2, marginBottom: 8 }}>Endre navn</div>
                      {!editingName ? <div style={{ display: "flex", alignItems: "center", gap: 12 }}><span style={{ fontSize: 14 }}>{fullName(profile)}</span><button onClick={function() { setEditingName(true); setEditFirstName(profile.first_name); setEditLastName(profile.last_name); }} style={{ ...pill(false, false), padding: "4px 14px", fontSize: 11 }}>Endre</button></div> : <div style={{ display: "flex", flexDirection: "column", gap: 8 }}><div style={{ display: "flex", gap: 8 }}><input type="text" placeholder="Fornavn" value={editFirstName} onChange={function(e) { setEditFirstName(e.target.value); }} style={{ ...iS, flex: 1 }} autoFocus /><input type="text" placeholder="Etternavn" value={editLastName} onChange={function(e) { setEditLastName(e.target.value); }} style={{ ...iS, flex: 1 }} /></div><div style={{ display: "flex", gap: 8 }}><button onClick={updateName} style={{ ...pill(false, true), padding: "7px 16px" }}>Lagre</button><button onClick={function() { setEditingName(false); }} style={{ ...pill(false, false), padding: "7px 16px" }}>Avbryt</button></div></div>}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: T2, marginBottom: 8 }}>E-post</div>
                      {!editingEmail ? <div style={{ display: "flex", alignItems: "center", gap: 12 }}><span style={{ fontSize: 14 }}>{session.user.email}</span><button onClick={function() { setEditingEmail(true); setNewEmail(""); }} style={{ ...pill(false, false), padding: "4px 14px", fontSize: 11 }}>Endre</button></div> : <div style={{ display: "flex", gap: 8 }}><input type="email" placeholder="Ny e-postadresse" value={newEmail} onChange={function(e) { setNewEmail(e.target.value); }} style={{ ...iS, flex: 1 }} autoFocus /><button onClick={changeEmailFn} style={{ ...pill(false, true), padding: "7px 16px" }}>Lagre</button><button onClick={function() { setEditingEmail(false); setNewEmail(""); }} style={{ ...pill(false, false), padding: "7px 16px" }}>Avbryt</button></div>}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: T2, marginBottom: 8 }}>Endre fylke</div>
                      {!editingFylke ? <div style={{ display: "flex", alignItems: "center", gap: 12 }}><span style={{ fontSize: 14 }}>{profile.city || "Ikke valgt"}</span><button onClick={function() { setEditingFylke(true); setEditFylke(profile.city); }} style={{ ...pill(false, false), padding: "4px 14px", fontSize: 11 }}>Endre</button></div> : <div style={{ display: "flex", gap: 8 }}><select value={editFylke} onChange={function(e) { setEditFylke(e.target.value); }} style={{ ...selS, flex: 1 }}><option value="">Velg fylke</option>{FYLKER.map(function(f) { return <option key={f} value={f}>{f}</option>; })}</select><button onClick={updateFylke} style={{ ...pill(false, true), padding: "7px 16px" }}>Lagre</button><button onClick={function() { setEditingFylke(false); }} style={{ ...pill(false, false), padding: "7px 16px" }}>Avbryt</button></div>}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: T2, marginBottom: 8 }}>Endre passord</div>
                      {!changingPassword ? <button onClick={function() { setChangingPassword(true); }} style={{ ...pill(false, false), padding: "4px 14px", fontSize: 11 }}>Endre passord</button> : <div style={{ display: "flex", gap: 8 }}><input type="password" placeholder="Nytt passord (min. 6 tegn)" value={newPassword} onChange={function(e) { setNewPassword(e.target.value); }} style={{ ...iS, flex: 1 }} autoFocus /><button onClick={changePasswordFn} style={{ ...pill(false, true), padding: "7px 16px" }}>Lagre</button><button onClick={function() { setChangingPassword(false); setNewPassword(""); }} style={{ ...pill(false, false), padding: "7px 16px" }}>Avbryt</button></div>}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: T2, marginBottom: 8 }}>Slett konto</div>
                      {!showDeleteConfirm ? <button onClick={function() { setShowDeleteConfirm(true); }} style={{ fontSize: 11, color: DANGER, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, textDecoration: "underline", padding: 0 }}>Slett kontoen min permanent</button> : <div style={{ background: "rgba(255,120,120,0.10)", border: "1px solid rgba(255,163,163,0.35)", borderRadius: 10, padding: 18 }}><div style={{ fontSize: 13, fontWeight: 600, color: DANGER, marginBottom: 8 }}>Er du sikker?</div><div style={{ fontSize: 12, color: T2, marginBottom: 14 }}>Profilen, løpene, sluttidene, løpsrapportene og følgingene dine slettes med en gang. Det kan ikke angres.</div><div style={{ display: "flex", gap: 8 }}><button onClick={deleteAccount} disabled={deletingAccount} style={{ opacity: deletingAccount ? 0.6 : 1, fontFamily: FONT, fontSize: 12, padding: "7px 18px", borderRadius: 20, border: "1px solid #FFA3A3", background: "#FFA3A3", color: INK, cursor: "pointer" }}>{deletingAccount ? "Sletter..." : "Ja, slett kontoen"}</button><button onClick={function() { setShowDeleteConfirm(false); }} style={pill(false, false)}>Avbryt</button></div></div>}
                    </div>
                  </div>
                )}
                <button onClick={function() { setShowFeedback(true); }} style={{ ...menuRow, borderTop: "1px solid " + LINE }}><span>Savner du noe? Si fra</span>{chevron(false, true)}</button>
                <button onClick={handleLogout} style={{ ...menuRow, borderTop: "1px solid " + LINE, color: T2 }}>Logg ut</button>
              </div>
            )}
          </div>
        ); })()}

        {/* ═══ RACE DETAIL ═══ */}
        {view === "race" && selectedRace && (function() {
          var grp = groupOf(selectedRace), many = grp.distances.length > 1;
          var picked = many && distFilter ? grp.distances.find(function(d) { return d.label === distFilter; }) : null;
          var scope = picked ? picked.ids : grp.ids;
          var inScope = entries.filter(function(e) { return scope.includes(e.race_id); });
          var distOf = function(entry) { var d = grp.distances.find(function(x) { return x.ids.includes(entry.race_id); }); return d ? displayDistance(d.label) : ""; };
          // Tempogrupper gir bare mening når alle løper like langt
          var labels = inScope.map(distOf).filter(function(x, i, l) { return l.indexOf(x) === i; });
          var scopeDistance = labels.length === 1 ? labels[0] : labels.length ? null : selectedRace.distance;
          var ownEntries = myEntries.filter(function(e) { return grp.ids.includes(e.race_id); });
          var fromFriend = !!invitedBy && grp.ids.includes(invitedBy.race) && !ownEntries.length && selectedRace.date >= today && !incoming.some(function(q) { return q.group === grp.id; });
          return (
          <div style={{ padding: "28px 0 20px" }}>
            <h1 style={{ fontSize: "clamp(29px, 8.2vw, 38px)", fontWeight: 500, margin: "0 0 10px", letterSpacing: "-0.035em", lineHeight: 1.12 }}>{grp.main.name}</h1>
            <div style={{ fontSize: 14, color: T2, marginBottom: 8 }}>{raceLocation(selectedRace)} · {many ? distanceText(grp) : displayDistance(selectedRace.distance)} · {selectedRace.end_date && selectedRace.end_date > selectedRace.date ? formatSpan(selectedRace.date, selectedRace.end_date) : formatDate(selectedRace.date)}</div>
            {raceTypeLabel(selectedRace.type) && <span style={{ display: "inline-block", fontSize: 11, fontWeight: 600, color: T2, background: "rgba(255,255,255,0.10)", border: "1px solid " + EDGE, padding: "3px 10px", borderRadius: 10, marginBottom: 8 }}>{[raceTypeLabel(selectedRace.type), inOut(selectedRace)].filter(Boolean).join(" · ")}</span>}
            {grp.main.user_created && !grp.races.some(function(r) { return r.date_checked; }) && <div style={{ fontSize: 11, color: T3, marginBottom: 8 }}>Lagt til av bruker — verifiser dato hos arrangør</div>}
            {selectedRace.date >= today && grp.races.some(function(r) { return r.date_checked; }) && <div style={{ fontSize: 12, color: ACCENT, fontWeight: 500, marginBottom: 8 }}>✓ Datoen er bekreftet hos arrangøren</div>}
            <div style={{ fontSize: 12, color: T3, marginBottom: 20 }}>{(function(n) { return n === 1 ? "1 løper registrert" : n + " løpere registrert"; })(entriesOf(selectedRace.id).length)}</div>

            {(function() { var x = incoming.find(function(q) { return q.group === grp.id; }); return x ? <section style={inviteBox}>{inviteCard(x, true, false)}</section> : null; })()}

            {fromFriend && (function() {
              var who = profiles.find(function(p) { return p.id === invitedBy.id; });
              var follow = !!who && !who.is_private && !followingIds.includes(who.id);
              return <InvitedBy name={invitedBy.first_name} going={invitedBy.going} race={grp.main} follow={follow} busy={nudging} distances={grp.distances.map(function(d) { return { label: d.label, text: displayDistance(d.label), id: d.race.id }; })}
                onNo={function() { setInvitedBy(null); }} onYes={async function(d) { setNudging(true); var ok = await addRaceToMyList(d.id); if (ok && follow) await toggleFollow(who.id); setNudging(false); }} />;
            })()}

            {fromFriend ? null : !ownEntries.length ? (
              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: choosingDist ? 14 : 28 }}>
                <button onClick={function() { if (many) setChoosingDist(!choosingDist); else addRaceToMyList(selectedRace.id); }} aria-expanded={many ? choosingDist : undefined} style={{ fontSize: 13, fontWeight: 600, padding: "9px 24px", borderRadius: 22, border: "1px solid #fff", background: "#fff", color: INK, cursor: "pointer", fontFamily: FONT }}>+ Legg til i mine løp</button>
                <ShareRace race={selectedRace} />
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: choosingDist ? 14 : 28 }}>
                <span style={{ fontSize: 12, fontWeight: 500, color: ACCENT, background: ACCENT_SOFT, padding: "5px 14px", borderRadius: 14 }}>✓ {many ? ownEntries.map(distOf).join(" og ") : "Lagt til i dine løp"}</span>
                <ShareRace race={selectedRace} />
              </div>
            )}

            {!isMeet(selectedRace) && !isStafett(selectedRace.name) && (function() {
              var own = ownEntries.length === 1 ? ownEntries[0] : null;
              if (ownEntries.length > 1 || (own && own.result) || fromFriend) return null;
              if (!choosingDist) return <div style={{ margin: "-14px 0 20px" }}><button onClick={function() { setChoosingDist(true); if (!many) setOtherDist(""); }} style={{ fontFamily: FONT, fontSize: 12, color: T2, background: "none", border: "none", padding: "4px 0", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>{own ? "Bytt distanse" : many ? "Se distansene" : "Skal du løpe en annen distanse?"}</button></div>;
              return (
                <section style={{ ...gCard, borderRadius: 20, padding: "16px 20px 18px", marginBottom: 20 }}>
                  <h2 style={{ ...sT, marginBottom: 12 }}>{selectedRace.date < today ? "Hvilken distanse løp du?" : "Velg distanse"}</h2>
                  <div role="group" aria-label="Velg distanse" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {grp.distances.map(function(d) { return <Chip key={d.label} on={!!own && d.ids.includes(own.race_id)} onClick={function() { chooseDistance(d.race, own); }}>{displayDistance(d.label)}</Chip>; })}
                    <Chip on={otherDist !== null} onClick={function() { setOtherDist(otherDist === null ? "" : null); }}>Annen</Chip>
                  </div>
                  {otherDist !== null && <form onSubmit={function(e) { e.preventDefault(); addDistance(grp, own); }} style={{ display: "flex", gap: 8, marginTop: 12 }}><input type="text" aria-label="Annen distanse" placeholder="F.eks. 15 km" value={otherDist} onChange={function(e) { setOtherDist(e.target.value); }} style={{ ...iS, flex: 1, minWidth: 0 }} /><button type="submit" disabled={savingRace || !otherDist.trim()} style={{ ...primary, flexShrink: 0, opacity: otherDist.trim() ? 1 : 0.5 }}>Legg til</button></form>}
                  {own && own.goal && <div style={{ fontSize: 12, color: T2, marginTop: 12 }}>Bytter du, må du sette nytt tidsmål.</div>}
                </section>
              );
            })()}

            {isMeet(selectedRace) && (function() {
              var own = myEntries.find(function(e) { return e.race_id === selectedRace.id; });
              if (!own) return null;
              var chosen = eventsOf(own);
              return (
                <section style={{ ...gCard, borderRadius: 20, padding: "16px 20px 18px", marginBottom: 14 }}>
                  <h2 style={{ ...sT, marginBottom: 12 }}>Hva skal du løpe?</h2>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{MEET_EVENTS[selectedRace.indoor ? "inne" : "ute"].map(function(x) { return <Chip key={x} on={chosen.includes(x)} onClick={function() { toggleEvent(own, x); }}>{x}</Chip>; })}</div>
                  <div style={{ fontSize: 12, color: T2, marginTop: 12, lineHeight: 1.5 }}>Velg én eller flere. Sjekk hos arrangøren hvilke øvelser som er med.</div>
                </section>
              );
            })()}

            {(function() {
              var site = raceWebsite(selectedRace);
              var res = raceResults(selectedRace, resultRows, today);
              var main = selectedRace.date <= today ? res.own || res.fixed : null;
              var years = allYears ? res.earlier : res.earlier.slice(0, 4);
              var archive = !main && res.fixed;
              var link = { fontSize: 13, fontWeight: 600, color: ACCENT, textDecoration: "none", padding: "13px 0", display: "flex", justifyContent: "space-between", alignItems: "center" };
              // Samme løp og distanse forrige gang, med dem som sto på lista da
              var counted = function(r) { return entriesOf(r.id).length; };
              var last = selectedRace.date < today ? null : races.filter(function(r) { return r.date < today && raceKey(r.name) === raceKey(selectedRace.name) && counted(r) > 0; }).sort(function(a, b) { return b.date.localeCompare(a.date); })[0];
              return (
                <div style={{ ...gCard, borderRadius: 20, padding: "2px 20px", marginBottom: 14 }}>
                  {main && <a href={safeUrl(main.url)} target="_blank" rel="noopener noreferrer" style={{ ...link, borderBottom: "1px solid " + LINE }}><span>{main.year ? "Se resultatlista " + main.year : "Se resultatlista"}{main.source && <span style={{ display: "block", fontSize: 12, fontWeight: 400, color: T2, marginTop: 3 }}>{main.source}</span>}</span><OutArrow /></a>}
                  {last && <button onClick={function() { openRace(last.id); }} style={{ ...link, fontFamily: FONT, background: "none", border: "none", borderBottom: "1px solid " + LINE, width: "100%", textAlign: "left", cursor: "pointer" }}><span>Se hvem som hadde løpet på lista i {last.date.slice(0, 4)} ({counted(last)})</span><span aria-hidden="true">›</span></button>}
                  <a href={site || searchLink(selectedRace, "løp")} target="_blank" rel="noopener noreferrer" style={link}><span>{site ? "Arrangørens nettside" : "Søk etter løpets nettside"}</span><OutArrow /></a>
                  {signupText(selectedRace) && <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, padding: "13px 0", borderTop: "1px solid " + LINE }}><span style={{ fontWeight: 600 }}>{signupText(selectedRace)}</span><span style={{ color: T2, textAlign: "right" }}>sjekket {formatDate(signupOf(selectedRace).signup_checked).replace(/ \d+$/, "")}</span></div>}
                  {!main && selectedRace.date < today && <a href={searchLink(selectedRace, "resultater")} target="_blank" rel="noopener noreferrer" style={{ ...link, borderTop: "1px solid " + LINE }}><span>Søk etter resultater</span><OutArrow /></a>}
                  {(res.earlier.length > 0 || archive) && (
                    <div style={{ borderTop: "1px solid " + LINE, padding: "14px 0 16px" }}>
                      <h2 style={{ ...eyebrow, marginBottom: 12 }}>Tidligere resultater</h2>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {years.map(function(x) { return <a key={x.year} href={safeUrl(x.url)} target="_blank" rel="noopener noreferrer" aria-label={"Resultater " + x.year} style={{ ...pill(false, false), textDecoration: "none" }}>{x.year}</a>; })}
                        {res.earlier.length > years.length && <button onClick={function() { setAllYears(true); }} style={{ ...pill(false, false), color: T2 }}>Vis alle</button>}
                        {archive && <a href={safeUrl(archive.url)} target="_blank" rel="noopener noreferrer" style={{ ...pill(false, false), textDecoration: "none" }}>Alle år hos arrangøren</a>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {selectedRace.date >= today && (function() {
              var items = alsoFor(selectedRace);
              return items.length > 0 && panel("De som løper dette, løper også", null, <div>{items.map(function(x, i) { return raceRow(x.race, <span aria-hidden="true" style={{ color: T3 }}>›</span>, alsoLine(x), i === items.length - 1); })}</div>, "", { marginBottom: 14 });
            })()}

            <div style={{ marginBottom: 20 }}>
              {!showReport && !reportSent && (
                <span onClick={function() { setShowReport(true); }} style={{ fontSize: 11, color: T3, cursor: "pointer", textDecoration: "underline" }}>Feil i informasjonen?</span>
              )}
              {reportSent && (
                <span style={{ fontSize: 12, color: ACCENT }}>Takk for tilbakemeldingen!</span>
              )}
              {showReport && (
                <div style={{ marginTop: 8, ...gCard, borderRadius: 14, padding: 20 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Rapporter feil</div>
                  <label style={lS}>Hva er feil?</label>
                  <select value={reportCategory} onChange={function(e) { setReportCategory(e.target.value); }} style={{ ...selS, marginBottom: 12 }}>
                    <option value="">Velg type</option>
                    <option value="Feil dato">Feil dato</option>
                    <option value="Feil sted">Feil sted</option>
                    <option value="Skrivefeil i navn">Skrivefeil i navn</option>
                    <option value="Feil distanse">Feil distanse</option>
                    <option value="Løpet er avlyst">Løpet er avlyst</option>
                    <option value="Duplikat">Duplikat av et annet løp</option>
                    <option value="Annet">Annet</option>
                  </select>
                  <label style={lS}>Kommentar (valgfritt)</label>
                  <input type="text" placeholder="F.eks. riktig dato er 15. mai" value={reportComment} onChange={function(e) { setReportComment(e.target.value); }} style={iS} />
                  <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                    <button onClick={submitReport} disabled={!reportCategory} style={{ ...pill(false, true), fontSize: 12, padding: "8px 20px", opacity: reportCategory ? 1 : 0.4 }}>Send inn</button>
                    <button onClick={function() { setShowReport(false); setReportCategory(""); setReportComment(""); }} style={pill(false, false)}>Avbryt</button>
                  </div>
                </div>
              )}
            </div>

            {many && inScope.length + (picked ? 1 : 0) > 0 && (function() {
              var withRunners = grp.distances.map(function(d) { return [d.label, entries.filter(function(e) { return d.ids.includes(e.race_id); }).length]; }).filter(function(x) { return x[1] > 0; });
              if (withRunners.length < 2) return null;
              return <div role="group" aria-label="Vis distanse" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>{[["", entriesOf(selectedRace.id).length]].concat(withRunners).map(function(x) { return <Chip key={x[0]} on={distFilter === x[0]} onClick={function() { setDistFilter(x[0]); setTempoFilter(null); }}>{(x[0] ? displayDistance(x[0]) : "Alle") + " (" + x[1] + ")"}</Chip>; })}</div>;
            })()}

            {/* Tempo groups / Etapper */}
            {(function() {
              var re = inScope;
              if (isStafett(selectedRace.name)) {
                // Etappe view for Holmenkollstafetten
                var etappeCount = {};
                re.forEach(function(e) { if (e.goal && e.goal.match(/^Etappe \d+$/)) { var nr = parseInt(e.goal.split(" ")[1]); etappeCount[nr] = (etappeCount[nr] || 0) + 1; } });
                return (
                  <div style={{ marginBottom: 24 }}>
                    <button onClick={function() { if (etappeFilter) { setEtappeFilter(null); } else { setEtappeFilter("_show"); } }} style={{ fontFamily: FONT, fontSize: 11, fontWeight: 500, padding: "5px 12px", borderRadius: 14, border: "1px solid " + EDGE, background: etappeFilter && etappeFilter !== "_show" ? "#fff" : "transparent", color: etappeFilter && etappeFilter !== "_show" ? INK : T2, cursor: "pointer" }}>{etappeFilter && etappeFilter !== "_show" ? "Etappe " + etappeFilter + " ✕" : "Filtrer på etappe"}</button>
                    {(etappeFilter === "_show" || (etappeFilter && etappeFilter !== "_show")) && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
                        {STAFETT_ETAPPER.map(function(et) {
                          var count = etappeCount[et.nr] || 0;
                          var isActive = etappeFilter === et.nr;
                          return <div key={et.nr} onClick={function() { setEtappeFilter(isActive ? null : et.nr); }} style={{ background: isActive ? "#fff" : "rgba(255,255,255,0.07)", border: "1px solid " + (isActive ? "#fff" : "rgba(255,255,255,0.5)"), borderRadius: 10, padding: "10px 14px", cursor: "pointer", transition: "all 0.15s ease", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div>
                              <span style={{ fontSize: 13, fontWeight: 700, color: isActive ? INK : T1 }}>Etappe {et.nr}</span>
                              <span style={{ fontSize: 12, color: isActive ? "rgba(27,27,31,0.68)" : T2, marginLeft: 8 }}>{et.dist}</span>
                              <div style={{ fontSize: 11, color: isActive ? "rgba(27,27,31,0.68)" : T3, marginTop: 2 }}>{et.fra} → {et.til}</div>
                            </div>
                            {count > 0 && <span style={{ fontSize: 11, fontWeight: 600, color: isActive ? INK : ACCENT, background: isActive ? "rgba(27,27,31,0.10)" : ACCENT_SOFT, padding: "2px 8px", borderRadius: 8 }}>{count} {count === 1 ? "løper" : "løpere"}</span>}
                          </div>;
                        })}
                      </div>
                    )}
                    <div style={{ fontSize: 11, color: T3, marginTop: 8 }}>Velg din etappe under <span onClick={function() { openProfile(profile); }} style={{ color: ACCENT, cursor: "pointer", fontWeight: 500 }}>Profil</span></div>
                  </div>
                );
              }
              if (isMeet(selectedRace)) {
                var evs = MEET_EVENTS[selectedRace.indoor ? "inne" : "ute"].map(function(x) { return [x, re.filter(function(e) { return eventsOf(e).includes(x); }).length]; }).filter(function(x) { return x[1] > 0; });
                if (!evs.length) return null;
                return <div style={{ marginBottom: 24 }}><h2 style={{ ...sT, marginBottom: 10 }}>Øvelser</h2><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{evs.map(function(x) { return <Chip key={x[0]} on={eventFilter === x[0]} onClick={function() { setEventFilter(eventFilter === x[0] ? "" : x[0]); }}>{x[0]} ({x[1]})</Chip>; })}</div></div>;
              }
              // Normal tempo groups
              var tg = scopeDistance ? getTempoGroups(re, scopeDistance) : [];
              if (!tg.length) return null;
              return (
                <div style={{ marginBottom: 24 }}>
                  <h2 style={{ ...sT, marginBottom: 10 }}>Tempogrupper</h2>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {tg.map(function(g) {
                      var isActive = tempoFilter && tempoFilter.label === g.label;
                      return <div key={g.label} onClick={function() { setTempoFilter(isActive ? null : g); }} style={{ background: isActive ? "#fff" : "rgba(255,255,255,0.07)", border: "1px solid " + (isActive ? "#fff" : "rgba(255,255,255,0.5)"), borderRadius: 10, padding: "8px 14px", display: "flex", alignItems: "center", gap: 8, cursor: "pointer", transition: "all 0.15s ease" }}><span style={{ fontSize: 13, fontWeight: 600, color: isActive ? INK : T1 }}>{g.label}</span><span style={{ fontSize: 11, color: isActive ? "rgba(27,27,31,0.68)" : T2 }}>{g.count} {g.count === 1 ? "løper" : "løpere"}</span></div>;
                    })}
                  </div>
                  <div style={{ fontSize: 11, color: T3, marginTop: 8 }}>Legg til eller endre din målsetning under <span onClick={function() { openProfile(profile); }} style={{ color: ACCENT, cursor: "pointer", fontWeight: 500 }}>Profil</span></div>
                </div>
              );
            })()}

            {/* Fylke filter - only when 20+ runners */}
            {(function() {
              var re = inScope;
              if (re.length < 20) return null;
              var fylker = {};
              re.forEach(function(e) {
                var p = profiles.find(function(pr) { return pr.id === e.user_id; });
                if (p && p.city) { fylker[p.city] = (fylker[p.city] || 0) + 1; }
              });
              var fylkeList = Object.keys(fylker).sort().map(function(f) { return { name: f, count: fylker[f] }; });
              if (fylkeList.length < 2) return null;
              return (
                <div style={{ marginBottom: 20 }}>
                  <button onClick={function() { if (fylkeFilter) { setFylkeFilter(null); } else { setFylkeFilter("_show"); } }} style={{ fontFamily: FONT, fontSize: 11, fontWeight: 500, padding: "5px 12px", borderRadius: 14, border: "1px solid " + EDGE, background: fylkeFilter && fylkeFilter !== "_show" ? "#fff" : "transparent", color: fylkeFilter && fylkeFilter !== "_show" ? INK : T2, cursor: "pointer" }}>{fylkeFilter && fylkeFilter !== "_show" ? "Fylke: " + fylkeFilter + " ✕" : "Filtrer på fylke"}</button>
                  {(fylkeFilter === "_show" || (fylkeFilter && fylkeFilter !== "_show")) && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                      {fylkeList.map(function(f) {
                        var isActive = fylkeFilter === f.name;
                        return <div key={f.name} onClick={function() { setFylkeFilter(isActive ? null : f.name); }} style={{ background: isActive ? "#fff" : "rgba(255,255,255,0.07)", border: "1px solid " + (isActive ? "#fff" : "rgba(255,255,255,0.5)"), borderRadius: 10, padding: "6px 12px", display: "flex", alignItems: "center", gap: 6, cursor: "pointer", transition: "all 0.15s ease" }}><span style={{ fontSize: 12, fontWeight: 600, color: isActive ? INK : T1 }}>{f.name}</span><span style={{ fontSize: 10, color: isActive ? "rgba(27,27,31,0.68)" : T2 }}>{f.count}</span></div>;
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            <div style={{ ...gCard, borderRadius: 22, padding: "16px 20px 6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
              <h2 style={{ ...sT, marginBottom: 0 }}>Påmeldte løpere</h2>
              <button onClick={function() { setRaceSortByTime(function(v) { return !v; }); }} style={{ fontFamily: FONT, fontSize: 11, fontWeight: 500, padding: "5px 12px", borderRadius: 14, border: "1px solid " + EDGE, background: raceSortByTime ? "#fff" : "transparent", color: raceSortByTime ? INK : T2, cursor: "pointer" }}>{raceSortByTime ? "Sortert etter tid" : "Sorter etter tid"}</button>
            </div>

            {(function() {
              var re = inScope;
              if (!re.length) return <div style={{ fontSize: 14, color: T2 }}>Ingen har lagt til dette løpet ennå. Bli den første!</div>;
              // Apply tempo filter
              if (tempoFilter) {
                re = re.filter(function(e) { var secs = parseGoalSeconds(e.goal); return secs && secs >= tempoFilter.min && secs < tempoFilter.max; });
              }
              // Apply fylke filter
              if (fylkeFilter && fylkeFilter !== "_show") {
                re = re.filter(function(e) { var p = profiles.find(function(pr) { return pr.id === e.user_id; }); return p && p.city === fylkeFilter; });
              }
              // Apply etappe filter
              if (etappeFilter && etappeFilter !== "_show") {
                re = re.filter(function(e) { return e.goal === "Etappe " + etappeFilter; });
              }
              if (eventFilter && isMeet(selectedRace)) re = re.filter(function(e) { return eventsOf(e).includes(eventFilter); });
              if (!re.length) return <div style={{ fontSize: 13, color: T3, padding: "8px 0" }}>Ingen løpere med valgt filter</div>;
              var sorted;
              if (raceSortByTime) {
                sorted = [...re].sort(function(a, b) { var sa = parseGoalSeconds(a.goal); var sb = parseGoalSeconds(b.goal); if (sa && sb) return sa - sb; if (sa) return -1; if (sb) return 1; return 0; });
              } else {
                var fe = re.filter(function(e) { return followingIds.includes(e.user_id) || e.user_id === userId; });
                var oe = re.filter(function(e) { return !followingIds.includes(e.user_id) && e.user_id !== userId; });
                sorted = [...fe, ...oe];
              }
              return (
                <div>{sorted.map(function(entry) {
                  var p = profiles.find(function(pr) { return pr.id === entry.user_id; });
                  if (!p) return null;
                  var isMe = p.id === userId;
                  return (
                    <div key={entry.id} className="runner" style={{ padding: "16px 0", borderBottom: "1px solid " + LINE }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div onClick={function() { openProfile(p); }} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 12 }}>
                          <Av p={p} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 15, letterSpacing: "-0.2px" }}>{fullName(p)} {isMe && <span style={{ fontWeight: 400, color: T3 }}>{profile.is_private ? "(bare du ser dette)" : "(deg)"}</span>}</div>
                            <div style={{ fontSize: 12, color: T2 }}>{p.city}{many ? " · " + distOf(entry) : ""}{isMeet(selectedRace) && entry.event ? " · " + entry.event : ""}{entry.goal ? (isStafett(selectedRace.name) ? " · " + entry.goal : " · Mål: " + entry.goal) : ""}</div>
                          </div>
                        </div>
                        {!isMe && followButton(p)}
                      </div>
                      {/* Voting on race detail page */}
                      {entry.allow_guesses && (function() {
                        var opts = guessOptions.filter(function(o) { return o.entry_id === entry.id; }).sort(function(a,b) { return a.sort_order - b.sort_order; });
                        if (opts.length === 0) return null;
                        var entryGuesses = guesses.filter(function(g) { return g.entry_id === entry.id; });
                        var totalVotes = entryGuesses.length;
                        var myVote = entryGuesses.find(function(g) { return g.guesser_id === userId; });
                        return (
                          <div style={{ marginTop: 8, marginLeft: 44 }}>
                            <div style={{ fontSize: 11, color: T2, marginBottom: 4 }}>Gjett tiden · {totalVotes} stemme{totalVotes !== 1 ? "r" : ""}</div>
                            {opts.map(function(opt) {
                              var votes = entryGuesses.filter(function(g) { return g.option_id === opt.id; }).length;
                              var pct = totalVotes > 0 ? Math.round(votes / totalVotes * 100) : 0;
                              var isMyPick = myVote && myVote.option_id === opt.id;
                              return (
                                <div key={opt.id} onClick={function() { if (!isMe) submitVote(entry.id, opt.id); }} style={{ position: "relative", marginBottom: 3, borderRadius: 8, overflow: "hidden", cursor: isMe ? "default" : "pointer", border: isMyPick ? "1.5px solid " + ACCENT : "1px solid " + LINE }}>
                                  <div style={{ position: "absolute", top: 0, left: 0, bottom: 0, width: pct + "%", background: isMyPick ? "rgba(143,227,176,0.24)" : "rgba(255,255,255,0.09)", transition: "width 0.3s", borderRadius: 8 }} />
                                  <div style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px" }}>
                                    <span style={{ fontSize: 12, fontWeight: isMyPick ? 600 : 400, color: T2 }}>{opt.label}</span>
                                    <span style={{ fontSize: 11, color: T2, fontWeight: 500 }}>{pct}%</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}</div>
              );
            })()}

            </div>

            {/* Race reports from runners */}
            {(function() {
              var raceEntries = inScope.filter(function(e) { return e.report; });
              if (!raceEntries.length) return null;
              return (
                <div style={{ marginTop: 32 }}>
                  <h2 style={{ ...sT, marginBottom: 12 }}>Løpsrapporter</h2>
                  {raceEntries.map(function(entry) {
                    var p = profiles.find(function(pr) { return pr.id === entry.user_id; });
                    if (!p) return null;
                    return (
                      <div key={entry.id} style={{ ...gCard, borderRadius: 14, padding: "14px 16px", marginBottom: 10 }}>
                        <div onClick={function() { openProfile(p); }} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, cursor: "pointer" }}>
                          <Av p={p} />
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 14 }}>{fullName(p)}</div>
                            <div style={{ fontSize: 11, color: T2 }}>{entry.result || ""}</div>
                          </div>
                        </div>
                        <div style={{ fontSize: 13, color: T2, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{entry.report}</div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
          );
        })()}
      </main>

      {followMsg && <div onClick={function() { if (followMsg.profileId) { var p = profiles.find(function(pr) { return pr.id === followMsg.profileId; }); if (p) { openProfile(p); setFollowMsg(""); } } }} style={{ position: "fixed", bottom: "calc(104px + env(safe-area-inset-bottom))", left: 0, right: 0, margin: "0 auto", width: "fit-content", maxWidth: "min(90%, 420px)", textAlign: "center", background: "#fff", color: INK, fontSize: 13, fontWeight: 500, padding: "10px 24px", borderRadius: 20, boxShadow: "0 4px 24px rgba(0,0,0,0.2)", border: "1px solid " + LINE, zIndex: 200, fontFamily: FONT, animation: "fadeIn 0.3s ease", cursor: "pointer" }}>{followMsg.text} <span style={{ opacity: 0.7, fontSize: 11 }}>— se løpene</span></div>}
      {addRaceMsg && <div role="status" style={{ position: "fixed", bottom: "calc(104px + env(safe-area-inset-bottom))", left: 0, right: 0, margin: "0 auto", width: "fit-content", maxWidth: "min(90%, 420px)", textAlign: "center", background: "#fff", color: INK, fontSize: 13, fontWeight: 500, padding: "10px 24px", borderRadius: 20, boxShadow: "0 4px 24px rgba(0,0,0,0.2)", border: "1px solid " + LINE, zIndex: 400, fontFamily: FONT, animation: "fadeIn 0.3s ease" }}>{addRaceMsg}</div>}

      {showFeedback && (
        <div onClick={function() { setShowFeedback(false); }} onKeyDown={function(e) { if (e.key === "Escape") setShowFeedback(false); }} style={{ position: "fixed", inset: 0, zIndex: 150, background: "rgba(10,9,11,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div role="dialog" aria-modal="true" aria-label="Gi tilbakemelding" onClick={function(e) { e.stopPropagation(); }} style={{ ...solidGlass, borderRadius: 24, padding: 24, width: "100%", maxWidth: 420, boxSizing: "border-box" }}>
            <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.3px", marginBottom: 4 }}>Hva kan bli bedre?</div>
            <div style={{ fontSize: 13, color: T2, marginBottom: 14 }}>Ønsker, feil eller ideer. Bare vi som driver startlista leser det.</div>
            <textarea aria-label="Tilbakemelding" value={feedbackText} maxLength={2000} rows={5} autoFocus onChange={function(e) { setFeedbackText(e.target.value); }} placeholder="Jeg savner..." style={{ ...iS, border: "1px solid " + EDGE, resize: "vertical", lineHeight: 1.5 }} />
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button onClick={sendFeedback} disabled={!feedbackText.trim() || sendingFeedback} style={{ ...pill(false, true), fontSize: 13, padding: "9px 24px", opacity: !feedbackText.trim() || sendingFeedback ? 0.4 : 1 }}>{sendingFeedback ? "Sender..." : "Send"}</button>
              <button onClick={function() { setShowFeedback(false); }} style={{ ...pill(false, false), fontSize: 13 }}>Avbryt</button>
            </div>
          </div>
        </div>
      )}

      <footer className="foot" style={{ padding: "26px 20px", textAlign: "center", fontSize: 12, color: T2 }}>
        <div>startlista.no – Hva er ditt neste løp?</div>
        <div style={{ marginTop: 6 }}><a href="/personvern" style={{ color: T2, textDecoration: "underline" }}>Personvern</a> · <button onClick={function() { setShowFeedback(true); }} style={{ font: "inherit", color: T2, background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline" }}>Gi tilbakemelding</button></div>
      </footer>
    </div>
  );
}

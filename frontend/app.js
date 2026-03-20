/* ═══════════════════════════════════════════
   SMART CAMPUS AI  —  app.js
   Features: Dashboard, AI Chat (OpenAI),
   Events, Deadlines, Grade Tracker,
   Attendance Tracker, Study Planner,
   Wellness Tracker, Doc Assistant, Navigate
   ═══════════════════════════════════════════ */
 
// ── Config ────────────────────────────────
let apiKey = '';
let chatHistory = [];
let selectedMood = null;
 
// ── Campus locations ─────────────────────
const LOCS = [
  { id:'lib',    icon:'LIB', name:'Main Library',   floor:'Building A · Ground floor', hours:'8am–10pm',   tip:'Print cards at front desk. Quiet zones floors 2–3. Group rooms need advance booking via portal.', bg:'#fef9ee', tc:'#92400e', tags:['Study','Print','WiFi','Group rooms'] },
  { id:'health', icon:'MED', name:'Health Center',  floor:'Building C · First floor',  hours:'9am–5pm',    tip:'Walk-in before 11am. After-hours emergency ext. 1111. Counselling available Mon–Thu.',           bg:'#f0fdf4', tc:'#166534', tags:['Walk-in','Counselling','First aid'] },
  { id:'union',  icon:'SU',  name:'Student Union',  floor:'Building B · Ground floor', hours:'9am–8pm',    tip:'Club sign-ups, events board, printing, café. Check notice board for this week\'s events.',        bg:'#eff6ff', tc:'#1e40af', tags:['Clubs','Café','Events','Printing'] },
  { id:'sports', icon:'GYM', name:'Sports Complex', floor:'North campus',              hours:'6am–9pm',    tip:'Pool Tue/Thu/Sat. Gym induction required on first visit. Book courts 24hrs in advance.',          bg:'#fef3c7', tc:'#92400e', tags:['Gym','Pool','Courts','Booking req.'] },
  { id:'eat',    icon:'EAT', name:'Main Canteen',   floor:'Building A · Ground floor', hours:'7:30am–7pm', tip:'Meal plan accepted. Special menu Fridays. Veg/vegan labelled. 400 seats.',                       bg:'#fdf2f8', tc:'#9d174d', tags:['Meal plan','Vegan','400 seats'] },
  { id:'admin',  icon:'ADM', name:'Admin Office',   floor:'Main block · Room 101',     hours:'9am–4pm',    tip:'ID cards, transcripts (3 working days), fee receipts. Bring student ID.',                        bg:'#ecfdf5', tc:'#065f46', tags:['ID cards','Transcripts','Fees'] },
];
 
// ── Profile state ─────────────────────────
let profile = {
  events: [], deadlines: [], interests: {},
  grades: [], attendance: [], planner: [], wellness: []
};
 
// ── Persistence ───────────────────────────
function save() {
  try { localStorage.setItem('campusai_full', JSON.stringify(profile)); } catch(e) {}
}
 
function load() {
  try {
    const d = localStorage.getItem('campusai_full');
    if (d) profile = { ...profile, ...JSON.parse(d) };
  } catch(e) {}
}
 
// ── Utilities ─────────────────────────────
function today() { return new Date().toISOString().split('T')[0]; }
 
function daysLeft(ds) {
  return Math.ceil((new Date(ds) - new Date(today())) / 86400000);
}
 
function urgColor(p) {
  return p === 'High' ? '#ef4444' : p === 'Medium' ? '#f59e0b' : '#22c55e';
}
 
function catStyle(cat) {
  const m = { Tech:{bg:'#eff6ff',tc:'#1e40af'}, Cultural:{bg:'#fdf4ff',tc:'#7e22ce'}, Sports:{bg:'#fef9ee',tc:'#92400e'}, Academic:{bg:'#f0fdf4',tc:'#166534'}, Social:{bg:'#fdf2f8',tc:'#9d174d'}, Workshop:{bg:'#eff6ff',tc:'#1e40af'}, Arts:{bg:'#fdf2f8',tc:'#9d174d'}, Music:{bg:'#fefce8',tc:'#854d0e'} };
  return m[cat] || { bg:'#f5f3ee', tc:'#6b6760' };
}
 
function gradeColor(pct) {
  if (pct >= 75) return { bg:'#f0fdf4', tc:'#166534' };
  if (pct >= 50) return { bg:'#fefce8', tc:'#92400e' };
  return { bg:'#fef2f2', tc:'#991b1b' };
}
 
function moodEmoji(m) {
  return ['','😞','😔','😐','🙂','😄'][m] || '😐';
}
 
function moodLabel(m) {
  return ['','Bad','Low','Okay','Good','Great'][m] || 'Okay';
}
 
function nowTime() {
  return new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
}
 
function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
 
function formatMsg(t) {
  return escHtml(t)
    .replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')
    .replace(/\*(.*?)\*/g,'<em>$1</em>')
    .replace(/^- (.+)/gm,'<li style="margin-left:14px;margin-top:4px">$1</li>')
    .replace(/\n/g,'<br>');
}
 
// ── Tab switching ─────────────────────────
function switchTab(id) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + id).classList.add('active');
  const tabs = ['dashboard','chat','events','deadlines','grades','attendance','planner','wellness','docassist','navigate'];
  const idx = tabs.indexOf(id);
  if (idx >= 0) document.querySelectorAll('.nav-item')[idx].classList.add('active');
  const renders = { dashboard:renderDashboard, events:renderEvents, deadlines:renderDeadlines, grades:renderGrades, attendance:renderAttendance, planner:renderPlanner, wellness:renderWellness, navigate:renderNav };
  if (renders[id]) renders[id]();
}
 
// ── Metrics ───────────────────────────────
function updateMetrics() {
  document.getElementById('m-events').textContent = profile.events.length;
  document.getElementById('m-deadlines').textContent = profile.deadlines.filter(d => daysLeft(d.date) >= 0).length;
 
  // Avg grade
  if (profile.grades.length) {
    const avg = profile.grades.reduce((s, g) => s + (g.marks / g.total * 100), 0) / profile.grades.length;
    document.getElementById('m-gpa').textContent = Math.round(avg) + '%';
  } else {
    document.getElementById('m-gpa').textContent = '—';
  }
 
  // Attendance
  if (profile.attendance.length) {
    const present = profile.attendance.filter(a => a.status === 'present').length;
    const pct = Math.round((present / profile.attendance.length) * 100);
    document.getElementById('m-attend').textContent = pct + '%';
  } else {
    document.getElementById('m-attend').textContent = '—';
  }
 
  // Mood
  if (profile.wellness.length) {
    const last = profile.wellness[profile.wellness.length - 1];
    document.getElementById('m-mood').textContent = moodEmoji(last.mood);
  } else {
    document.getElementById('m-mood').textContent = '—';
  }
 
  // Deadline count badge
  const pending = profile.deadlines.filter(d => daysLeft(d.date) >= 0).length;
  const cnt = document.getElementById('nav-dl-count');
  if (pending > 0) { cnt.textContent = pending; cnt.style.display = 'flex'; }
  else cnt.style.display = 'none';
}
 
// ── Dashboard ─────────────────────────────
function renderDashboard() {
  updateMetrics();
 
  // Recommendations
  const rl = document.getElementById('recs-list');
  const topInterests = Object.entries(profile.interests).sort((a,b) => b[1]-a[1]).slice(0,3).map(e => e[0]);
  const weakSubjects = profile.grades
    .filter(g => (g.marks/g.total*100) < 60)
    .map(g => g.subject).slice(0,2);
  const urgentDl = profile.deadlines.filter(d => { const dl = daysLeft(d.date); return dl >= 0 && dl <= 3; });
 
  let recs = [];
  if (topInterests[0]) recs.push({ title:`${topInterests[0]} events this month`, sub:`Matches your top interest` });
  if (weakSubjects[0]) recs.push({ title:`Focus on ${weakSubjects[0]}`, sub:`Below 60% — needs improvement` });
  if (urgentDl[0]) recs.push({ title:`"${urgentDl[0].title}" due soon!`, sub:`${daysLeft(urgentDl[0].date)} days left — start now` });
  if (!recs.length) recs.push({ title:'Log events and grades', sub:'Get personalised recommendations' });
 
  rl.innerHTML = recs.map((r,i) => `
    <div class="rec-row">
      <div class="rec-num">0${i+1}</div>
      <div class="rec-body"><div class="rec-title">${r.title}</div><div class="rec-sub">${r.sub}</div></div>
    </div>`).join('');
 
  // Deadlines
  const dl = document.getElementById('dash-deadlines');
  const up = profile.deadlines.filter(d => daysLeft(d.date) >= 0).slice(0, 4);
  if (!up.length) { dl.innerHTML = '<div class="empty-msg">No upcoming deadlines</div>'; }
  else {
    dl.innerHTML = up.map(d => {
      const days = daysLeft(d.date), color = urgColor(d.priority);
      const label = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days}d left`;
      return `<div class="dl-row"><div class="dl-bar" style="background:${color}"></div><div class="dl-main"><div class="dl-title">${d.title}</div><div class="dl-meta">${d.course||d.type||''}</div></div><div class="dl-right"><div class="dl-days" style="color:${color}">${label}</div></div></div>`;
    }).join('');
  }
 
  // Grades on dashboard
  const dg = document.getElementById('dash-grades');
  if (!profile.grades.length) { dg.innerHTML = '<div class="empty-msg">No grades logged yet</div>'; }
  else {
    const subjectMap = {};
    profile.grades.forEach(g => {
      if (!subjectMap[g.subject]) subjectMap[g.subject] = [];
      subjectMap[g.subject].push(g.marks / g.total * 100);
    });
    dg.innerHTML = Object.entries(subjectMap).slice(0,4).map(([subj, pcts]) => {
      const avg = Math.round(pcts.reduce((a,b) => a+b, 0) / pcts.length);
      const c = gradeColor(avg);
      return `<div class="dl-row"><div class="dl-main"><div class="dl-title">${subj}</div></div><div style="font-size:15px;font-weight:600;font-family:'Instrument Serif',serif;color:${avg>=75?'#166534':avg>=50?'#92400e':'#991b1b'}">${avg}%</div></div>`;
    }).join('');
  }
}
 
// ── Events ────────────────────────────────
function addEvent() {
  const name  = document.getElementById('ev-name').value.trim();
  const cat   = document.getElementById('ev-cat').value;
  const date  = document.getElementById('ev-date').value || today();
  const club  = document.getElementById('ev-club').value.trim();
  const notes = document.getElementById('ev-notes').value.trim();
  if (!name) { alert('Please enter an event name.'); return; }
 
  profile.events.unshift({ name, cat, date, club, notes });
  profile.interests[cat] = (profile.interests[cat] || 0) + 1;
  if (club) profile.interests[club] = (profile.interests[club] || 0) + 1;
 
  document.getElementById('ev-name').value = '';
  document.getElementById('ev-club').value = '';
  document.getElementById('ev-notes').value = '';
 
  save(); renderEvents(); updateMetrics();
}
 
function renderEvents() {
  const el = document.getElementById('events-list');
  if (!profile.events.length) { el.innerHTML = '<div class="empty-msg">No events logged yet</div>'; }
  else {
    el.innerHTML = profile.events.map(e => {
      const s = catStyle(e.cat);
      return `<div class="ev-row"><div class="ev-chip" style="background:${s.bg};color:${s.tc}">${e.cat.slice(0,2).toUpperCase()}</div><div class="ev-main"><div class="ev-name">${e.name}</div><div class="ev-meta">${[e.club,e.cat,e.notes].filter(Boolean).join(' · ')}</div></div><div class="ev-date">${e.date}</div></div>`;
    }).join('');
  }
 
  const il = document.getElementById('interests-list');
  const keys = Object.keys(profile.interests);
  if (!keys.length) { il.innerHTML = '<div class="empty-msg">Log events to auto-detect interests</div>'; }
  else {
    const cls = ['t1','t2','t3','',''];
    il.innerHTML = keys.sort((a,b) => profile.interests[b]-profile.interests[a])
      .map((k,i) => `<span class="tag ${cls[i%5]}">${k} ×${profile.interests[k]}</span>`).join('');
  }
}
 
// ── Deadlines ─────────────────────────────
function addDeadline() {
  const title    = document.getElementById('dl-title').value.trim();
  const course   = document.getElementById('dl-course').value.trim();
  const date     = document.getElementById('dl-date').value;
  const priority = document.getElementById('dl-priority').value;
  const type     = document.getElementById('dl-type').value;
  if (!title) { alert('Please enter a title.'); return; }
  if (!date)  { alert('Please select a due date.'); return; }
 
  profile.deadlines.push({ title, course, date, priority, type });
  profile.deadlines.sort((a,b) => a.date.localeCompare(b.date));
 
  document.getElementById('dl-title').value  = '';
  document.getElementById('dl-course').value = '';
  document.getElementById('dl-date').value   = '';
 
  save(); renderDeadlines(); updateMetrics();
}
 
function removeDeadline(i) { profile.deadlines.splice(i,1); save(); renderDeadlines(); updateMetrics(); }
 
function renderDeadlines() {
  const el = document.getElementById('deadlines-list');
  if (!profile.deadlines.length) { el.innerHTML = '<div class="empty-msg">No deadlines added yet</div>'; return; }
  el.innerHTML = profile.deadlines.map((d,i) => {
    const days = daysLeft(d.date), color = urgColor(d.priority);
    const label = days < 0 ? 'Overdue' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days} days left`;
    return `<div class="dl-row"><div class="dl-bar" style="background:${color}"></div><div class="dl-main"><div class="dl-title">${d.title}</div><div class="dl-meta">${[d.course,d.type].filter(Boolean).join(' · ')}</div></div><div class="dl-right"><div class="dl-days" style="color:${color}">${label}</div><div class="dl-date">${d.date}</div></div><button class="dl-del" onclick="removeDeadline(${i})">×</button></div>`;
  }).join('');
}
 
// ── Grades ────────────────────────────────
function addGrade() {
  const subject = document.getElementById('gr-subject').value.trim();
  const code    = document.getElementById('gr-code').value.trim();
  const marks   = parseFloat(document.getElementById('gr-marks').value);
  const total   = parseFloat(document.getElementById('gr-total').value);
  const type    = document.getElementById('gr-type').value;
  const date    = document.getElementById('gr-date').value || today();
 
  if (!subject) { alert('Please enter a subject name.'); return; }
  if (isNaN(marks) || isNaN(total) || total <= 0) { alert('Please enter valid marks.'); return; }
  if (marks > total) { alert('Marks cannot exceed total marks.'); return; }
 
  profile.grades.unshift({ subject, code, marks, total, type, date });
  document.getElementById('gr-subject').value = '';
  document.getElementById('gr-code').value    = '';
  document.getElementById('gr-marks').value   = '';
 
  save(); renderGrades(); updateMetrics();
}
 
function removeGrade(i) { profile.grades.splice(i,1); save(); renderGrades(); updateMetrics(); }
 
function renderGrades() {
  const el = document.getElementById('grades-list');
  if (!profile.grades.length) { el.innerHTML = '<div class="empty-msg">No grades logged yet</div>'; }
  else {
    el.innerHTML = profile.grades.map((g,i) => {
      const pct = Math.round(g.marks / g.total * 100);
      const c = gradeColor(pct);
      return `<div class="gr-row"><div class="gr-badge" style="background:${c.bg};color:${c.tc}">${pct}%</div><div class="gr-main"><div class="gr-subject">${g.subject}${g.code?' · '+g.code:''}</div><div class="gr-meta">${g.type} · ${g.date} · ${g.marks}/${g.total}</div></div><div class="gr-pct" style="color:${c.tc}">${pct >= 75 ? '✓' : pct >= 50 ? '~' : '↓'}</div><button class="gr-del" onclick="removeGrade(${i})">×</button></div>`;
    }).join('');
  }
 
  // Stats
  if (profile.grades.length) {
    const pcts = profile.grades.map(g => ({ subj:g.subject, pct:g.marks/g.total*100 }));
    const avg = Math.round(pcts.reduce((s,g) => s+g.pct, 0) / pcts.length);
    document.getElementById('g-avg').textContent = avg + '%';
 
    const subjectMap = {};
    pcts.forEach(g => { if (!subjectMap[g.subj]) subjectMap[g.subj] = []; subjectMap[g.subj].push(g.pct); });
    const subjectAvgs = Object.entries(subjectMap).map(([s,arr]) => ({ s, avg: arr.reduce((a,b)=>a+b,0)/arr.length }));
    const best = subjectAvgs.sort((a,b) => b.avg-a.avg)[0];
    const weak = subjectAvgs.sort((a,b) => a.avg-b.avg)[0];
 
    document.getElementById('g-best').textContent = best ? best.s.slice(0,8) : '—';
    document.getElementById('g-weak').textContent = weak ? weak.s.slice(0,8) : '—';
  }
}
 
// ── Attendance ────────────────────────────
function addAttendance() {
  const subject = document.getElementById('att-subject').value.trim();
  const code    = document.getElementById('att-code').value.trim();
  const date    = document.getElementById('att-date').value || today();
  const status  = document.getElementById('att-status').value;
 
  if (!subject) { alert('Please enter a subject name.'); return; }
 
  profile.attendance.push({ subject, code, date, status });
  document.getElementById('att-subject').value = '';
  document.getElementById('att-code').value    = '';
 
  save(); renderAttendance(); updateMetrics();
}
 
function renderAttendance() {
  const el = document.getElementById('attendance-list');
  if (!profile.attendance.length) { el.innerHTML = '<div class="empty-msg">No attendance records yet</div>'; return; }
 
  // Group by subject
  const subjectMap = {};
  profile.attendance.forEach(a => {
    if (!subjectMap[a.subject]) subjectMap[a.subject] = { present:0, absent:0, late:0, total:0 };
    subjectMap[a.subject][a.status]++;
    subjectMap[a.subject].total++;
  });
 
  el.innerHTML = Object.entries(subjectMap).map(([subj, data]) => {
    const pct = Math.round(((data.present + data.late * 0.5) / data.total) * 100);
    const color = pct >= 75 ? '#22c55e' : pct >= 60 ? '#f59e0b' : '#ef4444';
    const warn = pct < 75 ? `<div class="att-warning">⚠ Below 75% minimum attendance</div>` : '';
    return `<div class="att-subject-block">
      <div class="att-subject-head">
        <span class="att-subject-name">${subj}</span>
        <span class="att-pct" style="color:${color}">${pct}%</span>
      </div>
      <div class="att-bar-wrap"><div class="att-bar" style="width:${pct}%;background:${color}"></div></div>
      <div class="att-counts">Present: ${data.present} · Absent: ${data.absent} · Late: ${data.late} · Total: ${data.total}</div>
      ${warn}
    </div>`;
  }).join('');
}
 
// ── Study Planner ─────────────────────────
function addStudySession() {
  const subject = document.getElementById('pl-subject').value.trim();
  const date    = document.getElementById('pl-date').value || today();
  const hours   = parseFloat(document.getElementById('pl-hours').value);
  const goal    = document.getElementById('pl-goal').value.trim();
  const status  = document.getElementById('pl-status').value;
 
  if (!subject) { alert('Please enter a subject.'); return; }
  if (isNaN(hours) || hours <= 0) { alert('Please enter valid hours.'); return; }
 
  profile.planner.push({ subject, date, hours, goal, status });
  profile.planner.sort((a,b) => a.date.localeCompare(b.date));
 
  document.getElementById('pl-subject').value = '';
  document.getElementById('pl-hours').value   = '';
  document.getElementById('pl-goal').value    = '';
 
  save(); renderPlanner();
}
 
function removePlannerItem(i) { profile.planner.splice(i,1); save(); renderPlanner(); }
 
function renderPlanner() {
  const el = document.getElementById('planner-list');
  if (!profile.planner.length) { el.innerHTML = '<div class="empty-msg">No sessions planned yet</div>'; document.getElementById('planner-stats').style.display='none'; return; }
 
  const statusColor = { planned:'#f59e0b', done:'#22c55e', missed:'#ef4444' };
  el.innerHTML = profile.planner.map((p,i) => `
    <div class="pl-row">
      <div class="pl-status-dot" style="background:${statusColor[p.status]}"></div>
      <div class="pl-main">
        <div class="pl-subject">${p.subject}</div>
        <div class="pl-meta">${p.date}${p.goal?' · '+p.goal:''} · <span style="color:${statusColor[p.status]};font-weight:500">${p.status}</span></div>
      </div>
      <div class="pl-hrs">${p.hours}h</div>
      <button class="pl-del" onclick="removePlannerItem(${i})">×</button>
    </div>`).join('');
 
  const totalHrs = profile.planner.reduce((s,p) => s+p.hours, 0);
  const doneHrs  = profile.planner.filter(p => p.status==='done').reduce((s,p) => s+p.hours, 0);
  document.getElementById('pl-total-hrs').textContent = totalHrs.toFixed(1);
  document.getElementById('pl-done-hrs').textContent  = doneHrs.toFixed(1);
  document.getElementById('planner-stats').style.display = 'block';
}
 
async function generateStudyPlan() {
  if (!apiKey) { alert('Please enter your OpenAI API key in the AI Chat tab first.'); return; }
 
  const btn = document.querySelector('[onclick="generateStudyPlan()"]');
  btn.textContent = '✦ Generating...';
  btn.disabled = true;
 
  const upcomingDL = profile.deadlines.filter(d => daysLeft(d.date) >= 0).slice(0,5)
    .map(d => `${d.title} (${d.course||d.type}, due in ${daysLeft(d.date)} days, ${d.priority} priority)`).join('; ') || 'none';
 
  const weakSubjects = profile.grades
    .filter(g => (g.marks/g.total*100) < 60).map(g => g.subject).join(', ') || 'none';
 
  const prompt = `Create a practical 7-day study plan for a college student.
Upcoming deadlines: ${upcomingDL}
Subjects needing improvement: ${weakSubjects}
Format: Day-by-day plan with subject, hours, and specific goal. Keep it concise and actionable.`;
 
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'Authorization':'Bearer '+apiKey },
      body: JSON.stringify({ model:'gpt-4o-mini', max_tokens:600, messages:[{ role:'user', content:prompt }] })
    });
    const data = await res.json();
    const plan = data.choices?.[0]?.message?.content || 'Could not generate plan. Check your API key.';
    document.getElementById('ai-plan').innerHTML = `<div class="ai-plan-output">${escHtml(plan)}</div>`;
  } catch(e) {
    document.getElementById('ai-plan').innerHTML = `<div class="ai-plan-output" style="color:#991b1b">Error: ${e.message}</div>`;
  }
 
  btn.textContent = '✦ Generate AI plan';
  btn.disabled = false;
}
 
// ── Wellness ──────────────────────────────
function selectMood(val) {
  selectedMood = val;
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
  document.querySelector(`[data-mood="${val}"]`).classList.add('selected');
}
 
function addWellness() {
  if (!selectedMood) { alert('Please select your mood.'); return; }
  const date   = document.getElementById('wl-date').value || today();
  const sleep  = parseFloat(document.getElementById('wl-sleep').value) || 0;
  const stress = parseInt(document.getElementById('wl-stress').value) || 5;
  const notes  = document.getElementById('wl-notes').value.trim();
 
  profile.wellness.push({ date, mood:selectedMood, sleep, stress, notes });
 
  document.getElementById('wl-sleep').value  = '';
  document.getElementById('wl-stress').value = '';
  document.getElementById('wl-notes').value  = '';
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
  selectedMood = null;
 
  save(); renderWellness(); updateMetrics();
}
 
function removeWellness(i) { profile.wellness.splice(i,1); save(); renderWellness(); updateMetrics(); }
 
function renderWellness() {
  const el = document.getElementById('wellness-list');
  if (!profile.wellness.length) { el.innerHTML = '<div class="empty-msg">No check-ins yet. Log your first one!</div>'; }
  else {
    el.innerHTML = [...profile.wellness].reverse().map((w,ri) => {
      const i = profile.wellness.length - 1 - ri;
      return `<div class="wl-row">
        <div class="wl-mood">${moodEmoji(w.mood)}</div>
        <div class="wl-main">
          <div class="wl-date">${w.date} · ${moodLabel(w.mood)}</div>
          <div class="wl-meta">Sleep: ${w.sleep}h · Stress: ${w.stress}/10${w.notes?' · '+w.notes:''}</div>
        </div>
        <button class="wl-del" onclick="removeWellness(${i})">×</button>
      </div>`;
    }).join('');
  }
 
  if (profile.wellness.length) {
    const avgMood   = (profile.wellness.reduce((s,w) => s+w.mood, 0) / profile.wellness.length).toFixed(1);
    const avgSleep  = (profile.wellness.reduce((s,w) => s+w.sleep, 0) / profile.wellness.length).toFixed(1);
    const avgStress = (profile.wellness.reduce((s,w) => s+w.stress, 0) / profile.wellness.length).toFixed(1);
    document.getElementById('wl-avg-mood').textContent   = moodEmoji(Math.round(avgMood));
    document.getElementById('wl-avg-sleep').textContent  = avgSleep + 'h';
    document.getElementById('wl-avg-stress').textContent = avgStress;
  }
}
 
// ── Document Assistant ────────────────────
async function analyseDoc() {
  const text   = document.getElementById('doc-text').value.trim();
  const action = document.getElementById('doc-action').value;
 
  if (!text) { alert('Please paste some text to analyse.'); return; }
  if (!apiKey) { alert('Please enter your OpenAI API key in the AI Chat tab first.'); return; }
 
  const prompts = {
    summarise:  `Summarise the following study material into clear, concise key points. Use bullet points. Be thorough but brief:\n\n${text}`,
    quiz:       `Generate 5 quiz questions with answers based on the following content. Format as Q: [question] A: [answer]:\n\n${text}`,
    explain:    `Explain the following content in simple, easy-to-understand language as if explaining to a first-year student:\n\n${text}`,
    mindmap:    `Create a structured mind map outline for the following content. Use indentation to show hierarchy. Main topic → subtopics → details:\n\n${text}`,
    flashcards: `Generate 8 flashcards from the following content. Format as: Front: [term/concept] | Back: [definition/explanation]:\n\n${text}`,
  };
 
  const btn = document.getElementById('doc-btn');
  btn.textContent = '✦ Analysing...';
  btn.disabled = true;
  document.getElementById('doc-output').innerHTML = '<div class="empty-msg">AI is thinking...</div>';
 
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'Authorization':'Bearer '+apiKey },
      body: JSON.stringify({ model:'gpt-4o-mini', max_tokens:1000, messages:[{ role:'user', content:prompts[action] }] })
    });
    const data = await res.json();
 
    if (!res.ok || data.error) {
      document.getElementById('doc-output').innerHTML = `<div style="color:#991b1b;font-size:13px">${data.error?.message || 'API error. Check your key.'}</div>`;
    } else {
      const result = data.choices?.[0]?.message?.content || 'No response received.';
      document.getElementById('doc-output').innerHTML = `<div class="doc-output-content">${formatMsg(result)}</div>`;
    }
  } catch(e) {
    document.getElementById('doc-output').innerHTML = `<div style="color:#991b1b;font-size:13px">Network error: ${e.message}</div>`;
  }
 
  btn.textContent = '✦ Analyse with AI';
  btn.disabled = false;
}
 
// ── AI Chat ───────────────────────────────
function saveKey() {
  const val = document.getElementById('api-key').value.trim();
  if (!val) { alert('Please paste your OpenAI API key.'); return; }
  if (!val.startsWith('sk-')) { alert('That doesn\'t look like an OpenAI key. It should start with sk-'); return; }
  apiKey = val;
  try { sessionStorage.setItem('campusai_openai_key', val); } catch(e) {}
  const ok = document.getElementById('key-ok');
  ok.style.display = 'inline';
  setTimeout(() => ok.style.display = 'none', 3000);
  refreshProfileStrip();
}
 
function refreshProfileStrip() {
  const evCount  = profile.events.length;
  const clubs    = new Set(profile.events.map(e => e.club).filter(Boolean)).size;
  const dlCount  = profile.deadlines.filter(d => daysLeft(d.date) >= 0).length;
  const grCount  = profile.grades.length;
  const setTag = (id, count, label, hasData) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = count + ' ' + label;
    el.className = 'p-tag' + (hasData ? ' active' : '');
  };
  setTag('pt-events',    evCount, 'events',    evCount > 0);
  setTag('pt-clubs',     clubs,   'clubs',     clubs   > 0);
  setTag('pt-deadlines', dlCount, 'deadlines', dlCount > 0);
  setTag('pt-grades',    grCount, 'grades',    grCount > 0);
}
 
function buildSystemPrompt() {
  const top = Object.entries(profile.interests).sort((a,b) => b[1]-a[1]).slice(0,5).map(([k,v]) => `${k}(${v}x)`).join(', ') || 'none yet';
  const evs = profile.events.slice(0,6).map(e => `${e.name}(${e.cat})`).join(', ') || 'none';
  const clubs = [...new Set(profile.events.map(e => e.club).filter(Boolean))].join(', ') || 'none';
  const dls = profile.deadlines.filter(d => daysLeft(d.date) >= 0).slice(0,5)
    .map(d => `${d.title}(${d.course||d.type}, ${daysLeft(d.date)}d left, ${d.priority})`).join('; ') || 'none';
  const grades = profile.grades.slice(0,6).map(g => `${g.subject}:${Math.round(g.marks/g.total*100)}%`).join(', ') || 'none';
  const attSummary = (() => {
    if (!profile.attendance.length) return 'none';
    const m = {};
    profile.attendance.forEach(a => { if (!m[a.subject]) m[a.subject]={p:0,t:0}; if(a.status==='present')m[a.subject].p++; m[a.subject].t++; });
    return Object.entries(m).map(([s,d]) => `${s}:${Math.round(d.p/d.t*100)}%`).join(', ');
  })();
  const lastMood = profile.wellness.length ? moodLabel(profile.wellness[profile.wellness.length-1].mood) : 'unknown';
 
  return `You are a Smart Campus AI Assistant with complete knowledge of this student's profile.
 
STUDENT PROFILE:
- Interests: ${top}
- Events attended: ${evs}
- Clubs: ${clubs}
- Upcoming deadlines: ${dls}
- Grades: ${grades}
- Attendance: ${attSummary}
- Latest mood: ${lastMood}
 
CAMPUS: Library(Bldg A,8am-10pm), Health Center(Bldg C,9am-5pm), Student Union(Bldg B,9am-8pm), Sports Complex(North,6am-9pm), Canteen(Bldg A,7:30-7pm), Admin(Main Rm101,9am-4pm).
 
Be warm, concise, and personalised. Use the student's actual data. Flag urgent deadlines and low attendance. Keep replies to 2-4 sentences or a short list.`;
}
 
async function sendChat(override) {
  const input = document.getElementById('chat-in');
  const msg   = (override || input.value).trim();
  if (!msg) return;

  input.value = '';
  autoResize(input);
  appendChatMsg('user', msg);
  chatHistory.push({ role: 'user', content: msg });

  const tid = showTyping();
  document.getElementById('send-btn').disabled = true;

  try {
    // calls YOUR backend — no CORS issue
    const res = await fetch('/api/chat', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        messages:  chatHistory,
        profile:   profile,
        studentId: 'student_001'
      })
    });

    const data = await res.json();
    removeTyping(tid);

    if (!res.ok || data.error) {
      appendChatMsg('bot', data.error || 'Something went wrong.', true);
      chatHistory.pop();
    } else {
      chatHistory.push({ role: 'assistant', content: data.reply });
      appendChatMsg('bot', data.reply);
    }

  } catch (err) {
    removeTyping(tid);
    chatHistory.pop();
    appendChatMsg('bot', 'Could not reach the server. Make sure your backend is running with: node backend/server.js', true);
  }

  document.getElementById('send-btn').disabled = false;
}
 
function quickSend(q) { switchTab('chat'); setTimeout(() => sendChat(q), 60); }
 
function appendChatMsg(role, text, isErr) {
  const el = document.getElementById('chat-body');
  const d  = document.createElement('div');
  d.className = `msg-row ${role}`;
  const av  = role === 'bot' ? '<div class="msg-av bot-av">✦</div>' : '<div class="msg-av user-av">Me</div>';
  const bub = isErr ? 'err-bub' : (role === 'bot' ? 'msg-bub bot-bub' : 'msg-bub user-bub');
  d.innerHTML = `${av}<div><div class="${bub}">${formatMsg(text)}</div><div class="msg-time">${nowTime()}</div></div>`;
  el.appendChild(d);
  el.scrollTop = el.scrollHeight;
}
 
let tc = 0;
function showTyping() {
  const id = 'ty' + (++tc);
  const el = document.getElementById('chat-body');
  const d  = document.createElement('div');
  d.className = 'msg-row bot'; d.id = id;
  d.innerHTML = '<div class="msg-av bot-av">✦</div><div><div class="msg-bub bot-bub"><div class="typing-dots"><span></span><span></span><span></span></div></div></div>';
  el.appendChild(d); el.scrollTop = el.scrollHeight;
  return id;
}
 
function removeTyping(id) { const e = document.getElementById(id); if (e) e.remove(); }
 
function clearChat() {
  chatHistory = [];
  document.getElementById('chat-body').innerHTML = '';
  appendChatMsg('bot', 'Chat cleared! Ask me anything about your campus life.');
}
 
function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}
 
// ── Navigate ──────────────────────────────
let filteredLocs = [...LOCS];
 
function renderNav() {
  document.getElementById('locs-grid').innerHTML = filteredLocs.map(l => `
    <div class="loc-card" id="loc-${l.id}" onclick="selectLoc('${l.id}')">
      <div class="loc-chip" style="background:${l.bg};color:${l.tc}">${l.icon}</div>
      <div class="loc-name">${l.name}</div>
      <div class="loc-floor">${l.floor}</div>
      <div class="loc-hours">${l.hours}</div>
    </div>`).join('');
  document.getElementById('loc-detail').innerHTML = '';
}
 
function filterLocs(q) {
  const s = q.toLowerCase();
  filteredLocs = LOCS.filter(l => l.name.toLowerCase().includes(s) || l.floor.toLowerCase().includes(s) || l.tags.some(t => t.toLowerCase().includes(s)));
  renderNav();
}
 
function selectLoc(id) {
  document.querySelectorAll('.loc-card').forEach(c => c.classList.remove('sel'));
  const card = document.getElementById('loc-' + id);
  if (card) card.classList.add('sel');
  const l = LOCS.find(x => x.id === id);
  if (!l) return;
  document.getElementById('loc-detail').innerHTML = `
    <div class="loc-detail-wrap">
      <div class="loc-detail-chip" style="background:${l.bg};color:${l.tc}">${l.icon}</div>
      <div>
        <div class="loc-detail-name">${l.name}</div>
        <div class="loc-detail-floor">${l.floor}</div>
        <div class="loc-pills">
          <span class="loc-pill">Open ${l.hours}</span>
          ${l.tags.map(t => `<span class="loc-pill">${t}</span>`).join('')}
        </div>
        <div class="loc-tip">${l.tip}</div>
      </div>
    </div>`;
}
 
// ── Init ──────────────────────────────────
(function init() {
  load();
  updateMetrics();
 
  const d = new Date();
  document.getElementById('head-date').textContent =
    d.toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'long', year:'numeric' });
 
  document.querySelectorAll('.nav-item').forEach((btn, i) => {
    const tabs = ['dashboard','chat','events','deadlines','grades','attendance','planner','wellness','docassist','navigate'];
    btn.addEventListener('click', () => switchTab(tabs[i]));
  });
 
  // Default dates
  ['ev-date','dl-date','gr-date','att-date','pl-date','wl-date'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = today();
  });
 
  // Restore API key
  try {
    const k = sessionStorage.getItem('campusai_openai_key');
    if (k) { apiKey = k; document.getElementById('api-key').value = k; }
  } catch(e) {}
 
  refreshProfileStrip();
  renderDashboard();
  renderNav();
})();
// Opened on its own on a phone, the app is laid out 680px wide and shrunk to fit: its toolbar needs that much
if (self === top && location.pathname.startsWith('/scholr-demo/') && screen.width < 680) document.querySelector('meta[name=viewport]').content = 'width=680'
// This is a demo inside a portfolio: never ask the visitor for notification permission
if ('Notification' in window) Notification.requestPermission = async () => 'denied'
// Scholr scrolls to the current time. At night that shows an empty grid, so the demo opens on the morning instead.
(() => {
  const hour = new Date().getHours(); if (hour >= 8 && hour < 18) return
  const seen = new MutationObserver(() => {
    const grid = document.querySelector('.calendar-scroll'); if (!grid) return
    seen.disconnect(); requestAnimationFrame(() => { grid.scrollTop = grid.scrollHeight * 8 / 24 })
  })
  seen.observe(document, { childList: true, subtree: true })
})();

// Fills Scholr with a made-up semester, dated around today, the first time a visitor opens it.
(() => {
  const KEY = 'scholr-storage', MARK = 'scholr-demo-week-3'
  const now = new Date(), mon = new Date(now); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7))
  const week = mon.toDateString()
  try { if (localStorage.getItem(MARK) === week && localStorage.getItem(KEY)) return } catch { return }
  const at = (d, h, m = 0) => { const x = new Date(mon); x.setDate(x.getDate() + d); x.setHours(0, Math.round(h * 60) + m); const p = n => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}` } // local time, as Scholr writes it
  let n = 0; const id = () => 'demo-' + ++n, made = at(-30, 9)
  const block = (d, h, len, label = 'Work session', done = false) => ({ id: id(), label, startDate: at(d, h), endDate: at(d, h + len), done })
  const item = (name, type, due, workBlocks = [], done = false) => ({ id: id(), name, type, startDate: '', endDate: '', dueDate: due, notes: '', done, createdAt: made, workBlocks, ...(done ? { completedAt: at(0, 12) } : {}) })
  const lect = (name, days, h, m, mins) => days.map(d => ({ ...item(name, 'lecture', at(d, h, m)), startDate: at(d, h, m), endDate: at(d, h, m + mins) }))
  const course = (name, code, instructor, color, items) => ({ id: id(), name, code, instructor, color, items, createdAt: made, kind: 'class' })
  const courses = [
    course('Circuit Analysis', 'ECE 210', 'Dr. Okafor', '#1672b0', [...lect('Lecture', [0, 2, 4], 10, 0, 50), item('Problem set 6', 'assignment', at(3, 23, 0), [block(1, 13, 2), block(2, 15, 1.5)]), item('Lab 4 write-up', 'assignment', at(4, 19), [block(3, 14, 2)]), item('Midterm 2', 'exam', at(9, 18), [block(4, 13, 2, 'Review'), block(5, 11, 2, 'Practice exam')])]),
    course('Linear Algebra', 'MATH 221', 'Prof. Lindqvist', '#d9622b', [...lect('Lecture', [1, 3], 9, 0, 80), item('Homework 8', 'assignment', at(2, 23), [block(0, 14, 2, 'Work session', true)], true), item('Homework 9', 'assignment', at(9, 23), [block(4, 16, 1.5)]), { ...item('Homework 7', 'assignment', at(-5, 23), [block(-8, 14, 1.5, 'Work session', true), block(-6, 16, 1.5, 'Work session', true)], true) }, { ...item('Homework 10', 'assignment', at(11, 23)) }]),
    course('Data Structures', 'CS 260', 'Dr. Marsh', '#2f8f5b', [...lect('Lecture', [0, 2], 12, 0, 80), item('Project 3: hash maps', 'assignment', at(8, 23), [block(1, 16, 2.5), block(3, 17, 2)]), item('Reading: chapter 11', 'reading', at(2, 12), [block(1, 11, 1)])]),
  ]
  const state = { courses, settings: { theme: 'light', accentColor: '#1672b0', calDays: 5, weekStart: 1, googleAccounts: [], schedWorkStart: 9, schedWorkEnd: 21 }, hiddenCalendarIds: [], gcalItemSyncMap: {}, externalCals: [], activeTimer: null }
  try { localStorage.setItem(KEY, JSON.stringify({ state, version: 1 })); localStorage.setItem(MARK, week) } catch {}
})()

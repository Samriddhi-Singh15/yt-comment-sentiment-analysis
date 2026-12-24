const API_URL = "https://yt-comment-sentiment-analysis-jnnl.onrender.com/predict"; // the waiter (Flask)
const MAX_COMMENTS = 500;

const GROUPS = [
  { value: 1, name: "Positive" },
  { value: 0, name: "Neutral" },
  { value: -1, name: "Negative" },
];

const title = document.getElementById("title");
const score = document.getElementById("score");
const statusText = document.getElementById("status");
const stats = document.getElementById("stats");
const bars = document.getElementById("bars");
const trend = document.getElementById("trend");
const chart = document.getElementById("chart");
const note = document.getElementById("note");
const common = document.getElementById("common");
const words = document.getElementById("words");

// Small words that tell us nothing, so we don't count them
const SKIP_WORDS = new Set(`the and for you your yours are was were been being this that these those
  with from have has had not but can could will would should just all any some its it's i'm i've
  he's she's that's what's there's they're we're you're don't didn't doesn't isn't wasn't can't
  won't his him her hers she they them their theirs our ours who what when where why how which
  than then there here about into out over also too very more most much many one get got did does
  doing because while only even still after before being other such own same again through
  off down between both each few`.split(/\s+/));

// Find the video ID in the link, like youtube.com/watch?v=THIS_PART
function getVideoId(link) {
  const url = new URL(link || "about:blank");
  if (url.hostname !== "www.youtube.com") return null;
  return url.searchParams.get("v");
}

// Ask YouTube for comments, 100 at a time
async function getComments(videoId) {
  const comments = [];
  let pageToken = "";

  do {
    const params = new URLSearchParams({
      part: "snippet",
      videoId: videoId,
      maxResults: 100,
      textFormat: "plainText",
      key: API_KEY,
    });
    if (pageToken) params.set("pageToken", pageToken);

    const response = await fetch(`https://www.googleapis.com/youtube/v3/commentThreads?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error("YouTube says: " + data.error.message);

    for (const item of data.items) {
      const info = item.snippet.topLevelComment.snippet;
      comments.push({
        text: info.textDisplay,
        author: info.authorDisplayName,
        likes: info.likeCount,
        date: new Date(info.publishedAt),
      });
    }
    pageToken = data.nextPageToken;
  } while (pageToken && comments.length < MAX_COMMENTS);

  return comments.slice(0, MAX_COMMENTS);
}

// Send the comments to Flask and get the answers
async function getSentiments(comments) {
  let answers;
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comments: comments.map((comment) => comment.text) }),
    });
    if (!response.ok) throw new Error(`Status ${response.status}`);
    answers = await response.json();
  } catch (error) {
    // The free server sleeps when nobody uses it, and needs time to wake up
    console.error(error);
    throw new Error("The online app may be waking up. Wait 3 minutes, then open me again.");
  }

  // Flask answers in the same order, so answer 1 belongs to comment 1
  return comments.map((comment, i) => ({ ...comment, sentiment: answers[i].sentiment }));
}

// Small helper: make an HTML element with a class and some text
function make(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// The big title: which group has the most comments?
function drawTitle(results) {
  const counts = GROUPS.map((group) => results.filter((result) => result.sentiment === group.value).length);
  const biggest = Math.max(...counts);
  const winners = GROUPS.filter((group, i) => counts[i] === biggest);
  title.textContent = winners.length === 1 ? `Mostly ${winners[0].name.toLowerCase()}` : "Mixed feelings";
}

// Score out of 10: all negative is 0, all neutral is 5, all positive is 10
function getScore(results) {
  const sum = results.reduce((total, result) => total + result.sentiment, 0);
  const average = sum / results.length; // between -1 and 1
  return ((average + 1) / 2) * 10;
}

function drawScore(results) {
  score.append(make("b", "", getScore(results).toFixed(1)), " / 10");
}

// The three small numbers under the title
function drawStats(results) {
  const people = new Set(results.map((result) => result.author)).size;
  const words = results.reduce((sum, result) => sum + result.text.trim().split(/\s+/).length, 0);

  const numbers = [
    [results.length, "comments"],
    [people, "people"],
    [Math.round(words / results.length), "words on average"],
  ];
  for (const [number, name] of numbers) {
    const stat = make("div", "stat", ` ${name}`);
    stat.prepend(make("b", "", number));
    stats.appendChild(stat);
  }
}

// One comment with its writer and likes
function makeComment(result) {
  const comment = make("div", "comment");
  const likes = result.likes === 1 ? "1 like" : `${result.likes} likes`;
  comment.append(make("p", "", result.text), make("small", "", `${result.author} · ${likes}`));
  return comment;
}

// Click a bar to open its comments, click again to close
function toggleGroup(box) {
  for (const other of bars.children) {
    const open = other === box && !box.classList.contains("open");
    other.classList.toggle("open", open);
    other.querySelector(".bar").setAttribute("aria-expanded", open);
  }
}

function drawBars(results) {
  for (const group of GROUPS) {
    const matching = results.filter((result) => result.sentiment === group.value);
    matching.sort((a, b) => b.likes - a.likes); // most liked first
    const percent = Math.round((matching.length / results.length) * 100);

    const label = make("div", "label");
    label.append(
      make("span", "name", group.name),
      make("span", "count", matching.length),
      make("span", "percent", `${percent}%`),
      make("span", "arrow"),
    );

    const fill = make("div", "fill");
    fill.style.width = `${percent}%`;
    const track = make("div", "track");
    track.appendChild(fill);

    const bar = make("button", "bar");
    bar.setAttribute("aria-expanded", false);
    bar.append(label, track);

    const list = make("div", "list");
    list.append(...matching.map(makeComment));
    if (matching.length === 0) list.appendChild(make("div", "comment", "No comments here."));

    // The class (like "positive") picks the color in popup.css
    const box = make("div", `group ${group.name.toLowerCase()}`);
    box.append(bar, list);
    bar.addEventListener("click", () => toggleGroup(box));
    bars.appendChild(box);
  }
}

// Put comments in date order, then cut them into equal groups (at most 8)
function getTimeGroups(results) {
  const sorted = [...results].sort((a, b) => a.date - b.date);
  const count = Math.min(8, Math.floor(sorted.length / 5)); // at least 5 comments in each
  const groups = [];
  for (let i = 0; i < count; i++) {
    const start = Math.round((i * sorted.length) / count);
    const end = Math.round(((i + 1) * sorted.length) / count);
    groups.push(sorted.slice(start, end));
  }
  return groups;
}

function showDate(date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// The line chart: one dot for the score of each time group
function drawTrend(results) {
  const groups = getTimeGroups(results);
  if (groups.length < 2) return; // too few comments for a line

  const width = 320;
  const step = (width - 44) / (groups.length - 1);
  const points = groups.map((group, i) => {
    const value = getScore(group);
    const from = showDate(group[0].date);
    const to = showDate(group[group.length - 1].date);
    const dates = from === to ? from : `${from} to ${to}`;
    return {
      x: 32 + i * step,
      y: 100 - value * 9, // score 0 is at the bottom, 10 is at the top
      text: `${dates}: ${value.toFixed(1)} from ${group.length} comments`,
    };
  });

  const grid = [0, 5, 10].map((value) => {
    const y = 100 - value * 9;
    return `<line class="grid" x1="24" x2="${width}" y1="${y}" y2="${y}"/>
      <text x="16" y="${y + 4}" text-anchor="end">${value}</text>`;
  });
  const dots = points.map((point) => `<g class="point">
      <rect class="touch" x="${point.x - step / 2}" y="0" width="${step}" height="110"/>
      <circle class="dot" cx="${point.x}" cy="${point.y}" r="5"/>
    </g>`);
  const line = points.map((point) => `${point.x},${point.y}`).join(" ");

  // Only our own numbers go in here, never comment text, so innerHTML is safe
  chart.innerHTML = `<svg viewBox="0 0 ${width} 110" role="img">
    ${grid.join("")}<polyline class="line" points="${line}"/>${dots.join("")}</svg>`;
  chart.firstChild.setAttribute("aria-label", points.map((point) => point.text).join("; "));

  // Point at a dot to see its dates and score
  const help = "Oldest to newest. Point at a dot for its dates.";
  note.textContent = help;
  chart.querySelectorAll(".point").forEach((dot, i) => {
    dot.addEventListener("mouseenter", () => { note.textContent = points[i].text; });
  });
  chart.addEventListener("mouseleave", () => { note.textContent = help; });
  trend.hidden = false;
}

// Count how many comments use each word, and keep the top 12
function getCommonWords(results) {
  const counts = new Map();
  for (const result of results) {
    const text = result.text.toLowerCase().replaceAll("’", "'").replace(/https?:\S+/g, "");
    const found = text.match(/[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*/gu) || []; // letters in any language
    for (const word of new Set(found)) { // a Set, so one comment counts a word once
      if (word.length < 3 || SKIP_WORDS.has(word)) continue;
      counts.set(word, (counts.get(word) || 0) + 1);
    }
  }
  return [...counts]
    .filter(([word, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
}

function drawWords(results) {
  const top = getCommonWords(results);
  if (top.length === 0) return;

  const biggest = top[0][1];
  for (const [word, count] of top) {
    const item = make("span", "word", `${word} `);
    item.style.fontSize = `${13 + (count / biggest) * 11}px`;
    item.appendChild(make("small", "", count));
    words.appendChild(item);
  }
  common.hidden = false;
}

async function main() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const videoId = getVideoId(tab.url);
    if (!videoId) {
      statusText.textContent = "Please open a YouTube video first.";
      return;
    }

    statusText.textContent = "Getting comments...";
    const comments = await getComments(videoId);
    if (comments.length === 0) {
      statusText.textContent = "This video has no comments.";
      return;
    }

    statusText.textContent = `Reading ${comments.length} comments...`;
    const results = await getSentiments(comments);
    statusText.textContent = "Click a bar to read its comments, most liked first.";
    drawTitle(results);
    drawScore(results);
    drawStats(results);
    drawBars(results);
    drawTrend(results);
    drawWords(results);
  } catch (error) {
    statusText.textContent = error.message;
  }
}

main();

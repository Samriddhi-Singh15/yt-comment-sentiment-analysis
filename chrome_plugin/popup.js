const API_URL = "http://127.0.0.1:5001/predict"; // the waiter (Flask)
const MAX_COMMENTS = 500;

const GROUPS = [
  { value: 1, name: "Positive" },
  { value: 0, name: "Neutral" },
  { value: -1, name: "Negative" },
];

const title = document.getElementById("title");
const statusText = document.getElementById("status");
const stats = document.getElementById("stats");
const bars = document.getElementById("bars");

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
      });
    }
    pageToken = data.nextPageToken;
  } while (pageToken && comments.length < MAX_COMMENTS);

  return comments.slice(0, MAX_COMMENTS);
}

// Send the comments to Flask and get the answers
async function getSentiments(comments) {
  let response;
  try {
    response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comments: comments.map((comment) => comment.text) }),
    });
  } catch (error) {
    throw new Error("Flask is not running. Start it with: python flask_app/app.py");
  }
  if (!response.ok) throw new Error("Flask had a problem. Check its terminal.");
  const answers = await response.json();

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
    drawStats(results);
    drawBars(results);
  } catch (error) {
    statusText.textContent = error.message;
  }
}

main();
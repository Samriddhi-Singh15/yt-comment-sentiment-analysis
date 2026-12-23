const API_URL = "http://127.0.0.1:5001/predict"; // the waiter (Flask)
const MAX_COMMENTS = 500;

const GROUPS = [
  { value: 1, name: "Positive", color: "green" },
  { value: 0, name: "Neutral", color: "gray" },
  { value: -1, name: "Negative", color: "red" },
];

const statusText = document.getElementById("status");
const bars = document.getElementById("bars");
const list = document.getElementById("list");
let openGroup = null;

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
      comments.push(item.snippet.topLevelComment.snippet.textDisplay);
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
      body: JSON.stringify({ comments: comments }),
    });
  } catch (error) {
    throw new Error("Flask is not running. Start it with: python flask_app/app.py");
  }
  if (!response.ok) throw new Error("Flask had a problem. Check its terminal.");
  return response.json();
}

// Click a bar to open its comments, click again to close
function showComments(group, results) {
  list.textContent = "";
  if (openGroup === group.value) {
    openGroup = null;
    return;
  }
  openGroup = group.value;
  for (const result of results) {
    const line = document.createElement("p");
    line.textContent = result.comment;
    list.appendChild(line);
  }
}

function drawBars(results) {
  for (const group of GROUPS) {
    const matching = results.filter((result) => result.sentiment === group.value);
    const percent = Math.round((matching.length / results.length) * 100);

    const label = document.createElement("div");
    label.className = "label";
    label.textContent = `${group.name}: ${percent}% (${matching.length})`;

    const fill = document.createElement("div");
    fill.className = "fill";
    fill.style.width = percent + "%";
    fill.style.background = group.color;

    const bar = document.createElement("button");
    bar.className = "bar";
    bar.append(label, fill);
    bar.addEventListener("click", () => showComments(group, matching));
    bars.appendChild(bar);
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
    statusText.textContent = `${results.length} comments checked. Click a bar to read them.`;
    drawBars(results);
  } catch (error) {
    statusText.textContent = error.message;
  }
}

main();

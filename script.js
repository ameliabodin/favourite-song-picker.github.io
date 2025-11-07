// script.js — Spotify playlist ranking (merge sort version)

let songs = [];
let mergeQueue = [];
let currentPair = [];
let mergeStack = [];
let sortedSongs = [];
let comparisons = 0;
let expectedComparisons = 0;

// === File upload ===
document.getElementById("file-input").addEventListener("change", handleFileUpload);

async function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async function (event) {
    const text = event.target.result;
    songs = parseCSV(text);
    if (songs.length < 2) {
      alert("Need at least 2 songs!");
      return;
    }

    songs.forEach(song => (song.id = crypto.randomUUID()));

    // Show loading message
    const uploadSection = document.getElementById("upload-section");
    uploadSection.innerHTML = "<p>Fetching album covers, please wait...</p>";

    try {
      await enrichWithAlbumArt(songs);
    } catch (err) {
      console.warn("Album art fetch failed, continuing anyway.", err);
    }

    expectedComparisons = Math.ceil(songs.length * Math.log2(songs.length));

    document.getElementById("upload-section").classList.add("hidden");
    document.getElementById("comparison-area").classList.remove("hidden");

    mergeQueue = songs.map(song => [song]);
    nextMerge();
  };

  reader.readAsText(file);
}

// === CSV parser for Spotify-style files ===
function parseCSV(csv) {
  const lines = csv.split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"));
  const data = [];

  for (let i = 1; i < lines.length; i++) { // skip header
    const parts = lines[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/); // handle commas inside quotes
    if (parts.length >= 22) {
      const title = parts[1].replace(/^"|"$/g, '').trim();  // Song
      const artist = parts[2].replace(/^"|"$/g, '').trim(); // Artist
      const spotifyId = parts[21].replace(/^"|"$/g, '').trim(); // Spotify Track Id

      data.push({ title, artist, spotifyId });
    }
  }

  return data;
}


// === Fetch album art ===
async function getSpotifyAlbumArt(spotifyId) {
  try {
    const res = await fetch(`https://open.spotify.com/oembed?url=spotify:track:${spotifyId}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.thumbnail_url;
  } catch (err) {
    return null;
  }
}

async function enrichWithAlbumArt(songs) {
  const progressContainer = document.getElementById("album-art-progress");
  const progressFill = document.getElementById("album-art-progress-fill");
  progressContainer.style.display = "block";

  for (let i = 0; i < songs.length; i++) {
    const song = songs[i];
    song.albumArt = await getSpotifyAlbumArt(song.spotifyId);

    // Update progress
    const pct = Math.round(((i + 1) / songs.length) * 100);
    progressFill.style.width = pct + "%";
  }

  // Hide progress bar when done
  progressContainer.style.display = "none";

  return songs;
}


// === Merge Sort Control ===
function nextMerge() {
  if (mergeQueue.length === 1 && mergeStack.length === 0) {
    sortedSongs = mergeQueue[0];
    showResults();
    return;
  }

  if (mergeStack.length === 0) {
    const left = mergeQueue.shift();
    const right = mergeQueue.shift();
    mergeStack.push({ left, right, merged: [] });
  }

  const active = mergeStack[mergeStack.length - 1];
  const { left, right } = active;

  if (left.length === 0 || right.length === 0) {
    active.merged = active.merged.concat(left).concat(right);
    mergeQueue.push(active.merged);
    mergeStack.pop();
    nextMerge();
    return;
  }

  currentPair = [left[0], right[0]];
  updateUI();
}

// === UI update ===
function updateUI() {
  const s1 = currentPair[0];
  const s2 = currentPair[1];

  document.getElementById("song1").innerHTML = `
    <img src="${s1.albumArt || 'placeholder.png'}" alt="cover" height="120"><br>
    <strong>${s1.title}</strong><br>${s1.artist}
  `;

  document.getElementById("song2").innerHTML = `
    <img src="${s2.albumArt || 'placeholder.png'}" alt="cover" height="120"><br>
    <strong>${s2.title}</strong><br>${s2.artist}
  `;

  document.getElementById("progress").innerText = `Comparison ${comparisons} / ${expectedComparisons}`;
  updateProgressBar();
}

// === Progress bar ===
function updateProgressBar() {
  if (mergeQueue.length === 1 && mergeStack.length === 0) {
    document.getElementById("progress-bar-fill").style.width = "100%";
    return;
  }

  const pct = Math.min(99, (comparisons / expectedComparisons) * 100);
  document.getElementById("progress-bar-fill").style.width = pct + "%";
}

// === Choice handlers ===
document.getElementById("song1").addEventListener("click", () => choose(0));
document.getElementById("song2").addEventListener("click", () => choose(1));
document.getElementById("reset").addEventListener("click", resetGame);
document.getElementById("download").addEventListener("click", downloadResults);

function choose(choiceIndex) {
  const active = mergeStack[mergeStack.length - 1];
  const [left, right] = [active.left, active.right];

  active.merged.push(currentPair[choiceIndex]);
  if (choiceIndex === 0) left.shift();
  else right.shift();

  comparisons++;
  nextMerge();
}

// === Results ===
function showResults() {
  const tbody = document.querySelector("#ranking-table tbody");
  tbody.innerHTML = "";

  sortedSongs.forEach((song, i) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${i + 1}</td>
      <td><img src="${song.albumArt || 'placeholder.png'}" height="48"></td>
      <td>${song.title}</td>
      <td>${song.artist}</td>
    `;
    tbody.appendChild(row);
  });

  document.getElementById("comparison-area").classList.add("hidden");
  document.getElementById("results").classList.remove("hidden");
}

// === Reset ===
function resetGame() {
  songs = [];
  mergeQueue = [];
  mergeStack = [];
  currentPair = [];
  sortedSongs = [];
  comparisons = 0;
  expectedComparisons = 0;
  document.getElementById("upload-section").classList.remove("hidden");
  document.getElementById("comparison-area").classList.add("hidden");
  document.getElementById("results").classList.add("hidden");
  document.getElementById("progress-bar-fill").style.width = "0%";
  document.getElementById("file-input").value = "";
  document.getElementById("upload-section").innerHTML = `
    <h2>Upload your Spotify playlist CSV</h2>
    <input type="file" id="file-input" accept=".csv">
  `;
  document.getElementById("file-input").addEventListener("change", handleFileUpload);
}

// === Download results ===
function downloadResults() {
  const csv = ["Rank,Song,Artist"];
  sortedSongs.forEach((song, i) => {
    csv.push(`${i + 1},"${song.title}","${song.artist}"`);
  });

  const blob = new Blob([csv.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "spotify_ranking.csv";
  a.click();
  URL.revokeObjectURL(url);
}

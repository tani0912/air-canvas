import { FilesetResolver, HandLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

const video = document.getElementById("video");
const drawing = document.getElementById("drawing");
const cursor = document.getElementById("cursor");
const status = document.getElementById("status");
const draw = drawing.getContext("2d");
const pointer = cursor.getContext("2d");

const vision = await FilesetResolver.forVisionTasks(
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
const tracker = await HandLandmarker.createFromOptions(vision, {
  baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" },
  runningMode: "VIDEO",
  numHands: 1
});

video.srcObject = await navigator.mediaDevices.getUserMedia({ video: true });
video.onloadeddata = () => {
  drawing.width = cursor.width = video.videoWidth;
  drawing.height = cursor.height = video.videoHeight;
  status.textContent = "Show your hand";
  loop();
};

function loop() {
  const result = tracker.detectForVideo(video, performance.now());
  pointer.clearRect(0, 0, cursor.width, cursor.height);
  if (result.landmarks.length) {
    // convert 0-1 values into pixels
    handle(result.landmarks[0].map(p => ({ x: p.x * cursor.width, y: p.y * cursor.height })));
  }
  requestAnimationFrame(loop);
}

function dot(p, size) {
  pointer.beginPath();
  pointer.arc(p.x, p.y, size, 0, Math.PI * 2);
  pointer.fillStyle = "white";
  pointer.fill();
}

let color = "#00e5ff";
let last = null;

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let fistStart = null;
function handle(hand) {
      const open = [8, 12, 16, 20].filter(
    i => distance(hand[i], hand[0]) > distance(hand[i - 2], hand[0])).length;
  const touching = distance(hand[4], hand[8]) < 0.3 * distance(hand[0], hand[9]);

  if (open === 0) {            // fist
    fistStart ??= performance.now();
    if (performance.now() - fistStart > 1000) {
      draw.clearRect(0, 0, drawing.width, drawing.height);
    }
    last = null;
    return;
  }
  fistStart = null;

  if (open === 4 && !touching) {   // open palm
    draw.save();
    draw.globalCompositeOperation = "destination-out";
    draw.beginPath();
    draw.arc(hand[9].x, hand[9].y, 40, 0, Math.PI * 2);
    draw.fill();
    draw.restore();
    dot(hand[9], 40);
    last = null;
    return;
  }
  const tip = hand[8];
  // smoothing: move only halfway to the new position, which reduces shaking
  const point = last
    ? { x: (last.x + tip.x) / 2, y: (last.y + tip.y) / 2 }
    : tip;
  const pinching = distance(hand[4], hand[8]) < 0.3 * distance(hand[0], hand[9]);

  if (pinching && last) {
    draw.strokeStyle = color;
    draw.lineWidth = 6;
    draw.lineCap = "round";
    draw.beginPath();
    draw.moveTo(last.x, last.y);
    draw.lineTo(point.x, point.y);
    draw.stroke();
  }
  last = point;
  dot(point, pinching ? 5 : 10);
}
document.querySelectorAll("[data-color]").forEach(button => {
  button.onclick = () => color = button.dataset.color;
});

document.getElementById("save").onclick = () => {
  const out = document.createElement("canvas");
  out.width = drawing.width;
  out.height = drawing.height;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.translate(out.width, 0);
  ctx.scale(-1, 1);              // flip to match what you saw
  ctx.drawImage(drawing, 0, 0);
  const link = document.createElement("a");
  link.href = out.toDataURL("image/png");
  link.download = "air-art.png";
  link.click();
};
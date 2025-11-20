<?php
session_start();
if (isset($_SESSION['user'])) {
    header('Location: dashboard.php');
    exit;
}
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Community Support — Login</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="assets/css/style.css">
<style>
body {
  font-family: 'OpenDyslexic', Arial, sans-serif;
  background: #f8f9fa;
  color: #222;
  padding: 20px;
}
.container {
  max-width: 600px;
  margin: auto;
  background: white;
  padding: 25px;
  border-radius: 10px;
  box-shadow: 0 0 10px rgba(0,0,0,0.1);
}
button {
  font-family: inherit;
  font-size: 16px;
  margin: 5px;
  padding: 10px 20px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  background: #0056b3;
  color: white;
}
button:hover { background: #004090; }
.speak-btn {
  background: #888;
  padding: 6px 12px;
  border-radius: 50%;
  font-size: 18px;
  margin-left: 8px;
}
.speak-btn.active {
  background: #e63946;
  animation: pulse 1.2s infinite;
}
@keyframes pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.15); }
  100% { transform: scale(1); }
}
#mic-indicator {
  position: fixed;
  bottom: 25px;
  right: 25px;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: gray;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 28px;
  box-shadow: 0 0 8px rgba(0,0,0,0.2);
  transition: background 0.3s ease;
}
#mic-indicator.listening {
  background: #e63946;
}
</style>
</head>
<body>
<div class="container">
  <h1>Community Support for People with Disabilities</h1>
  <p>Welcome — login to start connecting, finding mentors and accessible places.</p>

  <form id="loginForm" onsubmit="return false;">
    <label for="email">Email</label><br>
    <input id="email" type="email" required>
    <button type="button" class="speak-btn" id="speakEmail">🎙️</button><br><br>

    <label for="password">Password</label><br>
    <input id="password" type="password" required>
    <button type="button" class="speak-btn" id="speakPassword">🎙️</button><br><br>

    <button id="loginBtn" type="submit">Login</button>
    <button id="registerBtn" type="button">Register</button>
  </form>

  <p>Tip: You can say “login”, “register”, “pause”, “resume”, “scroll down”, or press space to confirm.</p>
</div>

<div id="mic-indicator" title="Microphone Status">🎤</div>

<script>
let synth = window.speechSynthesis;
let utterance;
let isPaused = false;
let isSpeaking = false;
let recognition;
const micIndicator = document.getElementById("mic-indicator");
const emailField = document.getElementById("email");
const passwordField = document.getElementById("password");

// -------- READ SCREEN --------
function getVisibleText() {
  const elements = document.querySelectorAll("h1, h2, p, label, button");
  let text = "";
  elements.forEach(el => {
    const style = window.getComputedStyle(el);
    if (style.display !== "none" && el.innerText.trim()) text += el.innerText + ". ";
  });
  return text;
}
function readScreen() {
  stopReading();
  const text = getVisibleText();
  if (!text) return;
  utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.9;
  utterance.pitch = 1;
  isSpeaking = true;
  synth.speak(utterance);
  utterance.onend = () => {
    isSpeaking = false;
    if (recognition) recognition.start();
    micIndicator.classList.add("listening");
  };
}
function speakText(text){
  stopReading();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.95;
  synth.speak(u);
}
function pauseReading(){ if(synth.speaking&&!isPaused){synth.pause();isPaused=true;} }
function resumeReading(){ if(isPaused){synth.resume();isPaused=false;} }
function stopReading(){ synth.cancel();isPaused=false;isSpeaking=false; }

// -------- SPEECH RECOGNITION --------
window.SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (window.SpeechRecognition) {
  recognition = new window.SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = false;

  recognition.onstart = () => micIndicator.classList.add("listening");
  recognition.onend = () => { micIndicator.classList.remove("listening"); if(!isSpeaking) recognition.start(); };

  recognition.onresult = (e) => {
    const transcript = e.results[e.results.length-1][0].transcript.toLowerCase().trim();
    console.log("Heard:", transcript);
    if (isSpeaking) return;

    // Global navigation
    if (transcript.includes("pause")) pauseReading();
    else if (transcript.includes("resume")) resumeReading();
    else if (transcript.includes("read")) readScreen();
    else if (transcript.includes("scroll down")) window.scrollBy(0,300);
    else if (transcript.includes("scroll up")) window.scrollBy(0,-300);
    else if (transcript.includes("login")) document.getElementById("loginBtn").click();
    else if (transcript.includes("register")) document.getElementById("registerBtn").click();

    // Email input
    else if (transcript.includes("enter email") || transcript.includes("email input")) {
      speakText("Please say your email address after the beep.");
      recognition.stop();
      listenForInput(emailField, "email");
    }

    // Password input
    else if (transcript.includes("enter password") || transcript.includes("password input")) {
      speakText("Please say your password now.");
      recognition.stop();
      listenForInput(passwordField, "password");
    }
  };
}

// --------- Handle voice input for fields ---------
function listenForInput(field, label){
  if(!window.SpeechRecognition){ alert("Speech recognition not supported"); return; }
  const inputRecog = new window.SpeechRecognition();
  inputRecog.continuous = false;
  inputRecog.interimResults = false;
  micIndicator.classList.add("listening");
  inputRecog.start();
  inputRecog.onresult = (e)=>{
    const text = e.results[0][0].transcript.trim();
    field.value = text;
    speakText(`${label} entered: ${text}`);
  };
  inputRecog.onend = ()=>{
    micIndicator.classList.remove("listening");
    speakText(`You can say login, register, or enter another field.`);
    if (recognition) recognition.start();
  };
}

// -------- SPACEBAR SHORTCUT --------
document.addEventListener("keydown", (e)=>{
  if(e.code==="Space"){
    e.preventDefault();
    if(synth.speaking){
      if(isPaused) resumeReading();
      else pauseReading();
    } else readScreen();
  }
});

// -------- INIT --------
window.onload = ()=>{
  readScreen();
  const startRecognition=()=>{
    if(recognition) recognition.start();
    speakText("Voice recognition activated. You can say enter email, enter password, login, or scroll down.");
    document.removeEventListener("click", startRecognition);
    document.removeEventListener("keydown", startRecognition);
  };
  document.addEventListener("click", startRecognition);
  document.addEventListener("keydown", startRecognition);
};
</script>

</body>
</html>

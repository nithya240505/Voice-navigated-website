// speech.js — Fixed TTS Filtering and Voice Feedback
(() => {
  const DEBUG = true;
  function log(...args) { if (DEBUG) console.log("🎤 SPEECH:", ...args); }

  let loginRec = null;
  let active = false;
  let step = 0;
  let capturedEmail = "";
  let capturedPassword = "";
  let isListening = false;
  let isSpeaking = false;
  let consecutiveSilence = 0;
  let lastInputTime = 0;
  const INPUT_COOLDOWN = 1500;

  // Speech detection state
  let lastSpokenText = '';
  let speechStartTime = 0;
  let isSystemSpeaking = false;

  function extractConfirmationCommand(text) {
    if (text.includes('yes') || text.includes('correct') || text.includes('confirm') || text.includes('right')) {
      return 'yes';
    }
    if (text.includes('no') || text.includes('wrong') || text.includes('incorrect') || text.includes('repeat')) {
      return 'no';
    }
    return null;
  }

  function extractPassword(text) {
    const commonWords = [
      'yes', 'no', 'correct', 'wrong', 'confirm', 'ok', 'okay', 'please', 
      'now', 'save', 'clearly', 'clearly', 'and', 'the', 'a', 'an', 'is',
      'confirmed', 'password', 'my', 'your', 'say', 'record', 'set'
    ];
    
    const cleanText = text
      .replace(new RegExp('\\b(' + commonWords.join('|') + ')\\b', 'gi'), '')
      .replace(/\s+/g, ' ')
      .trim();
    
    log("Original text:", text, "Cleaned text:", cleanText);
    
    if (cleanText.length > 0 && cleanText.length < 50) {
      const finalPassword = cleanText.replace(/\s+/g, '');
      log("Extracted password:", finalPassword);
      return finalPassword;
    }
    
    const originalWords = text.split(/\s+/);
    const nonTTSWords = originalWords.filter(word => 
      !commonWords.includes(word.toLowerCase()) && 
      word.length > 1
    );
    
    if (nonTTSWords.length > 0) {
      const finalPassword = nonTTSWords.join('').replace(/\s+/g, '');
      log("Extracted password from non-TTS words:", finalPassword);
      return finalPassword;
    }
    
    log("No valid password found in:", text);
    return null;
  }

  function extractPasswordConfirmation(text) {
    const trimmedText = text.trim().toLowerCase();
    
    if (trimmedText === 'confirm' || trimmedText === 'yes' || trimmedText === 'ok' || trimmedText === 'okay') {
      return 'confirm';
    }
    if (trimmedText === 'retry' || trimmedText === 'no' || trimmedText === 'again' || trimmedText === 'new') {
      return 'retry';
    }
    if (trimmedText === 'repeat' || trimmedText === 'hear' || trimmedText === 'what' || trimmedText === 'say') {
      return 'repeat';
    }
    
    if (trimmedText.includes('confirm') || trimmedText.includes('yes') || trimmedText.includes('correct') || trimmedText.includes('use') || trimmedText.includes('okay')) {
      return 'confirm';
    }
    if (trimmedText.includes('retry') || trimmedText.includes('no') || trimmedText.includes('wrong') || trimmedText.includes('again') || trimmedText.includes('new') || trimmedText.includes('change')) {
      return 'retry';
    }
    if (trimmedText.includes('repeat') || trimmedText.includes('hear') || trimmedText.includes('what') || trimmedText.includes('say') || trimmedText.includes('tell')) {
      return 'repeat';
    }
    
    return null;
  }

  function extractFinalCommand(text) {
    if (text.includes('login') || text.includes('confirm') || text.includes('yes') || text.includes('proceed') || text.includes('continue')) {
      return 'login';
    }
    if (text.includes('restart') || text.includes('start over') || text.includes('no') || text.includes('begin')) {
      return 'restart';
    }
    return null;
  }

  function isMostlyTTSWords(text) {
    const ttsWords = [
      'confirmed', 'please', 'say', 'your', 'password', 'clearly',
      'email', 'will', 'be', 'recorded', 'what', 'would', 'you',
      'like', 'to', 'do', 'use', 'retry', 'repeat', 'hear'
    ];
    
    const words = text.toLowerCase().split(/\s+/);
    const ttsCount = words.filter(word => ttsWords.includes(word)).length;
    
    return (ttsCount / words.length) > 0.7;
  }

  function isValidInput(text, currentStep) {
    if (!text || text.trim().length === 0) {
      return false;
    }

    const trimmedText = text.trim().toLowerCase();
    
    // Block during system speech
    if (isSpeaking || isSystemSpeaking) {
      log("Ignoring input during system speech:", trimmedText);
      return false;
    }

    const now = Date.now();
    if (now - lastInputTime < INPUT_COOLDOWN) {
      log("Input too soon, ignoring:", trimmedText);
      return false;
    }

    const ttsPhrases = [
      'login window closed',
      'voice login successful',
      'logging you in',
      'voice login started',
      'voice login cancelled',
      'email will be',
      'email confirmed',
      'password recorded',
      'ready to login',
      'please say your',
      'starting voice login',
      'opening login',
      'accessability ready',
      'reading page',
      'pausing',
      'resuming',
      'password confirmed',
      'what would you like to do',
      'your password is',
      'logging in please wait',
      'password recorded as',
      'say confirm to use',
      'say retry to say',
      'say repeat to hear',
      'now please say your password clearly',
      'confirmed now please save your password clearly'
    ];

    if (trimmedText.split(/\s+/).length > 1) {
      const isExactTTS = ttsPhrases.some(phrase => {
        const normalizedPhrase = phrase.toLowerCase();
        const normalizedText = trimmedText.toLowerCase();
        return normalizedText.includes(normalizedPhrase) || 
               normalizedPhrase.includes(normalizedText);
      });

      if (isExactTTS) {
        log("Filtered exact TTS phrase:", trimmedText);
        return false;
      }

      const ttsKeywords = [
        'confirmed', 'please', 'say', 'your', 'password', 'clearly',
        'email', 'will', 'be', 'recorded', 'what', 'would', 'you',
        'like', 'to', 'do'
      ];

      const ttsKeywordCount = ttsKeywords.filter(keyword => trimmedText.includes(keyword)).length;
      const totalWords = trimmedText.split(/\s+/).length;
      
      if (ttsKeywordCount > 0 && (ttsKeywordCount / totalWords) > 0.5) {
        log("Filtered TTS-heavy phrase (", ttsKeywordCount, "/", totalWords, "words):", trimmedText);
        return false;
      }
    }

    const basicCommands = [
      'yes', 'no', 'correct', 'wrong', 'cancel', 'stop', 'help', 
      'confirm', 'retry', 'repeat', 'hear', 'again', 'login', 
      'restart', 'start over', 'proceed', 'save', 'clearly', 'now'
    ];
    
    const isBasicCommand = basicCommands.some(cmd => {
      if (trimmedText === cmd) {
        return true;
      }
      if (trimmedText.includes(cmd) && trimmedText.split(/\s+/).length <= 3) {
        return true;
      }
      return false;
    });

    if (isBasicCommand) {
      log("Allowing basic command:", trimmedText);
      lastInputTime = now;
      return true;
    }

    if (currentStep === 2) {
      if (trimmedText.split(/\s+/).length > 1) {
        const ttsKeywords = ['confirmed', 'please', 'say', 'your', 'password', 'clearly'];
        const ttsKeywordCount = ttsKeywords.filter(keyword => trimmedText.includes(keyword)).length;
        const totalWords = trimmedText.split(/\s+/).length;
        
        if (ttsKeywordCount > 2 && totalWords - ttsKeywordCount < 2) {
          log("Filtered password step TTS:", trimmedText);
          return false;
        }
      }
      lastInputTime = now;
      return true;
    }

    if (trimmedText.length < 2) {
      return false;
    }

    lastInputTime = now;
    return true;
  }

  function speak(text, cb) {
    if (window.speechSynthesis) {
      stopRecognitionTemporarily();
      
      window.speechSynthesis.cancel();
      
      setTimeout(() => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-IN";
        u.rate = 0.9;
        u.onstart = () => {
          isSpeaking = true;
          isSystemSpeaking = true;
          lastSpokenText = text.toLowerCase();
          speechStartTime = Date.now();
        };
        u.onend = () => { 
          log("Speech finished:", text);
          isSpeaking = false;
          setTimeout(() => {
            isSystemSpeaking = false;
            
            if (active && !isSpeaking) {
              startLoginRecognition();
            }
          }, 1000);
          if (cb) cb(); 
        };
        u.onerror = (e) => { 
          log("Speech error:", e); 
          isSpeaking = false;
          isSystemSpeaking = false;
          setTimeout(() => {
            if (active && !isSpeaking) {
              startLoginRecognition();
            }
          }, 1000);
          if (cb) cb(); 
        };
        window.speechSynthesis.speak(u);
      }, 300);
    }
  }

  function stopRecognitionTemporarily() {
    if (loginRec && isListening) {
      try {
        loginRec.stop();
        isListening = false;
        log("Stopped recognition for TTS");
      } catch (e) {
        log("Error stopping recognition for TTS:", e);
      }
    }
  }

  function showSpeechFeedback(text) {
    const speechFeedback = document.getElementById("speech-feedback");
    if (!speechFeedback) return;
    speechFeedback.textContent = text;
    speechFeedback.style.display = "block";
    clearTimeout(speechFeedback._t);
    speechFeedback._t = setTimeout(() => { 
      speechFeedback.style.display = "none"; 
    }, 3000);
    log("Feedback:", text);
  }

  function createRecognizer() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      log("SpeechRecognition not supported");
      return null;
    }
    const r = new SR();
    r.lang = "en-IN";
    r.interimResults = false;
    r.continuous = false;
    return r;
  }

  function ensureElements() {
    const modal = document.getElementById("login-modal");
    const email = document.getElementById("username");
    const pass = document.getElementById("password");
    const form = document.getElementById("login-form");
    const previewEmail = document.getElementById("preview-email");
    const previewPass = document.getElementById("preview-password");
    const voiceStatus = document.getElementById("voice-login-status");
    
    return { modal, email, pass, form, previewEmail, previewPass, voiceStatus };
  }

  function showVoiceLoginStatus() {
    const { voiceStatus } = ensureElements();
    if (voiceStatus) {
      voiceStatus.style.display = "block";
      log("Voice login status shown");
    }
  }

  function hideVoiceLoginStatus() {
    const { voiceStatus } = ensureElements();
    if (voiceStatus) {
      voiceStatus.style.display = "none";
      log("Voice login status hidden");
    }
  }

  function updatePreview() {
    const { previewEmail, previewPass } = ensureElements();
    if (previewEmail) {
      previewEmail.textContent = capturedEmail || "-";
    }
    if (previewPass) {
      previewPass.textContent = capturedPassword ? "*".repeat(capturedPassword.length) : "-";
    }
  }

  function resetLoginState() {
    log("Resetting login state");
    capturedEmail = "";
    capturedPassword = "";
    step = 0;
    active = false;
    isListening = false;
    isSpeaking = false;
    consecutiveSilence = 0;
    lastInputTime = 0;
    isSystemSpeaking = false;
    
    const { email, pass } = ensureElements();
    if (email) email.value = "";
    if (pass) pass.value = "";
    
    updatePreview();
    hideVoiceLoginStatus();
  }

  function processEmailInput(spokenText) {
    log("Processing email input for login:", spokenText);
    
    if (spokenText.includes(' ')) {
      const letters = spokenText.split(' ').filter(letter => letter.length === 1);
      if (letters.length > 0) {
        const email = letters.join('') + "@gmail.com";
        log("Letter-by-letter email for login:", email);
        return email;
      }
    }
    
    let username = spokenText.toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[^a-z0-9]/g, "")
      .replace(/dot/g, ".")
      .replace(/at/g, "@")
      .replace(/gmail/g, "")
      .replace(/com/g, "");
    
    if (!username || username.length < 1) {
      username = spokenText.replace(/\s+/g, "").toLowerCase();
    }
    
    username = username.replace(/@/g, '');
    const email = username + "@gmail.com";
    log("Processed email for login:", email);
    return email;
  }

  function startLoginRecognition() {
    if (isListening || isSpeaking || isSystemSpeaking) {
      log("Already listening or speaking, skipping start");
      return;
    }
    
    if (loginRec) {
      try { 
        loginRec.stop(); 
      } catch (e) { 
        log("Error stopping existing recognizer:", e); 
      }
      loginRec = null;
    }
    
    loginRec = createRecognizer();
    if (!loginRec) {
      speak("Speech recognition is not supported in this browser.");
      return;
    }

    loginRec.onresult = (ev) => {
      if (!active || isSpeaking || isSystemSpeaking) return;
      
      const transcript = ev.results[0][0].transcript.toLowerCase().trim();
      log(`Login heard: "${transcript}" at step: ${step}`);
      
      if (isValidInput(transcript, step)) {
        consecutiveSilence = 0;
        handleTranscript(transcript);
      } else {
        consecutiveSilence++;
      }
    };

    loginRec.onend = () => {
      log("Login recognizer ended, active:", active);
      isListening = false;
      if (active && !isSpeaking && !isSystemSpeaking) {
        setTimeout(() => {
          try { 
            loginRec.start(); 
            isListening = true;
          } catch (e) { 
            log("Login restart error:", e);
          }
        }, 1000);
      }
    };

    loginRec.onerror = (ev) => {
      log("Login recognizer error:", ev.error);
      isListening = false;
      
      if (ev.error === 'not-allowed') {
        speak("Microphone permission denied.");
        stopVoiceLogin();
        return;
      }
      
      if (active && !isSpeaking && !isSystemSpeaking) {
        setTimeout(() => {
          if (active && !isListening && !isSpeaking && !isSystemSpeaking) {
            startLoginRecognition();
          }
        }, 1000);
      }
    };

    try { 
      loginRec.start(); 
      isListening = true;
      log("Login recognizer started");
    } catch (e) { 
      log("Login start error:", e); 
    }
  }

  function handleTranscript(transcript) {
    const { email, pass } = ensureElements();
    
    if (isSpeaking || isSystemSpeaking) {
      log("Ignoring input during speech");
      return;
    }
    
    const trimmedText = transcript.trim().toLowerCase();
    
    if (trimmedText.includes("cancel") || trimmedText.includes("stop") || trimmedText.includes("disable voice") || trimmedText.includes("exit")) {
      speak("Cancelling voice login.");
      stopVoiceLogin();
      return;
    }

    if (trimmedText.includes("help")) {
      speak("You are in voice login. Say your email address, then your password. You can spell your email letter by letter. Say 'cancel' to stop.");
      return;
    }

    switch(step) {
      case 1: // Email capture
        capturedEmail = processEmailInput(trimmedText);
        
        if (email) email.value = capturedEmail;
        updatePreview();
        
        const usernamePart = capturedEmail.split('@')[0];
        const confirmationMsg = `Email will be: ${usernamePart.split('').join(' ')}. Is this correct? Say "yes" to continue or "no" to repeat.`;
        
        speak(confirmationMsg, () => {
          step = 1.5;
        });
        break;

      case 1.5: // Email confirmation
        const emailResponse = extractConfirmationCommand(trimmedText);
        
        if (emailResponse === 'yes') {
          speak(`Email confirmed. Now please say your password clearly.`, () => {
            step = 2;
          });
        } else if (emailResponse === 'no') {
          speak("Please say your email address again.", () => {
            step = 1;
          });
        } else {
          speak("Please say 'yes' to continue or 'no' to repeat the email.");
        }
        break;

      case 2: // Password capture
        if (isMostlyTTSWords(trimmedText)) {
          log("Ignoring system speech as password:", trimmedText);
          speak("I didn't catch your password. Please say your password clearly.", () => {
          });
          break;
        }
        
        const cleanPassword = extractPassword(trimmedText);
        
        if (cleanPassword && cleanPassword.length > 0) {
          capturedPassword = cleanPassword;
          if (pass) pass.value = capturedPassword;
          updatePreview();
          
          speak(`Password recorded. What would you like to do? Say "confirm" to use this password, "retry" to say it again, or "repeat" to hear the password.`, () => {
            step = 2.5;
          });
        } else {
          speak("I didn't catch your password. Please say your password clearly.");
        }
        break;

      case 2.5: // Password confirmation
        log("Processing password confirmation for text:", trimmedText);
        
        const passwordResponse = extractPasswordConfirmation(trimmedText);
        
        log("Extracted password response:", passwordResponse);
        
        if (passwordResponse === 'confirm') {
          speak(`Password confirmed. Ready to login. Say "login" to proceed or "restart" to start over.`, () => {
            step = 3;
          });
        } else if (passwordResponse === 'retry') {
          speak("Please say your password again.", () => {
            step = 2;
          });
        } else if (passwordResponse === 'repeat') {
          speak(`Your password is: ${capturedPassword.split('').join(' ')}. Say "confirm" to use this password, "retry" to say it again, or "repeat" to hear it again.`, () => {
            step = 2.5;
          });
        } else {
          speak("Please say 'confirm' to use this password, 'retry' to say it again, or 'repeat' to hear the password.");
        }
        break;

      case 3: // Final confirmation
        const finalResponse = extractFinalCommand(trimmedText);
        
        if (finalResponse === 'login') {
          speak("Logging you in. Please wait...", () => {
            showSpeechFeedback("Logging in...");
            
            // Submit the login credentials
            if (typeof window.submitVoiceLogin === "function") {
              window.submitVoiceLogin(capturedEmail, capturedPassword);
            } else {
              speak("Login function not available. Please try manual login.");
              stopVoiceLogin();
            }
          });
          return;
        } else if (finalResponse === 'restart') {
          capturedEmail = ""; 
          capturedPassword = "";
          if (email) email.value = "";
          if (pass) pass.value = "";
          updatePreview();
          step = 1;
          speak("Starting over. Please say your email address.", () => {
            startLoginRecognition();
          });
          return;
        } else {
          speak("Please say 'login' to proceed or 'restart' to start over.");
        }
        break;

      default:
        speak("Voice login started. Please say your email address. You can spell it letter by letter.", () => {
          step = 1;
        });
        break;
    }
  }

  function startVoiceLogin() {
    if (active) {
      speak("Voice login is already active.");
      return;
    }
    
    const { modal, email, pass } = ensureElements();
    if (!modal || !email || !pass) {
      speak("Login form not available.");
      return;
    }

    modal.style.display = "block";

    if (typeof window.stopVoiceMode === "function") {
      window.stopVoiceMode();
    }

    active = true;
    window.voiceLoginActive = true;
    step = 1;
    capturedEmail = "";
    capturedPassword = "";
    updatePreview();
    showVoiceLoginStatus();
    
    setTimeout(() => {
      speak("Voice login started. Please say your email address. You can spell it letter by letter. Say 'cancel' at any time to stop.", () => {
        step = 1;
        setTimeout(() => {
          startLoginRecognition();
        }, 1500);
      });
    }, 1000);
  }

  function stopVoiceLogin() {
    log("Stopping voice login");
    active = false;
    window.voiceLoginActive = false;
    try { 
      if (loginRec) {
        loginRec.onend = null;
        loginRec.stop(); 
      }
    } catch (e) { 
      log("Error stopping login recognizer:", e); 
    }
    loginRec = null;
    
    hideVoiceLoginStatus();
    
    const { modal } = ensureElements();
    if (modal) {
      modal.style.display = "none";
    }
    
    setTimeout(() => {
      if (typeof window.startVoiceMode === "function") {
        window.startVoiceMode();
      }
    }, 2000);
  }

  function endVoiceLogin() {
    log("Ending voice login completely");
    active = false;
    window.voiceLoginActive = false;
    try { 
      if (loginRec) {
        loginRec.onend = null;
        loginRec.stop(); 
      }
    } catch (e) { 
      log(e); 
    }
    loginRec = null;
    hideVoiceLoginStatus();
  }

  document.addEventListener('DOMContentLoaded', function() {
    const cancelBtn = document.getElementById("cancel-voice-login");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", stopVoiceLogin);
    }
  });

  window.startVoiceLogin = startVoiceLogin;
  window.stopVoiceLogin = stopVoiceLogin;
  window.endVoiceLogin = endVoiceLogin;

  log("speech.js loaded - Fixed TTS filtering and voice feedback");
})();
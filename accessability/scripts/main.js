 // main.js — Fixed Voice Feedback Loop and Page-Specific Commands
(() => {
  const DEBUG = true;
  function log(...args) { if (DEBUG) console.log("🔊 MAIN:", ...args); }

  let synth = window.speechSynthesis;
  let globalRec = null;
  let voiceModeActive = false;
  let spacebarState = {
    count: 0,
    timeout: null
  };

  // Read aloud state
  let isReading = false;
  let isPaused = false;

  // Voice command state
  let lastCommandTime = 0;
  let isSpeaking = false;
  let consecutiveNoise = 0;
  const COMMAND_COOLDOWN = 3000;

  // Global flags for blocking commands during processes
  window.registrationActive = false;
  window.voiceEditActive = false;
  window.voiceLoginActive = false;

  // Speech detection state
  let lastSpokenText = '';
  let speechStartTime = 0;
  let isSystemSpeaking = false;

  // MINIMAL TTS phrases that should be filtered out
  const TTS_PHRASES_TO_FILTER = [
    'voice mode activated',
    'voice commands disabled',
    'reading page content',
    'pausing reading',
    'resuming reading',
    'dyslexic font enabled',
    'dyslexic font disabled',
    'high contrast enabled',
    'high contrast disabled',
    'accessability ready'
  ];

  // Helper function to get current user
  function getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem('currentUser'));
    } catch (e) {
      return null;
    }
  }

  function shouldAllowSpeech() {
    if (window.registrationActive || window.voiceLoginActive || window.voiceEditActive) {
      return false;
    }
    return true;
  }

  function speak(text, cb) {
    if (!shouldAllowSpeech() && !text.includes("Voice mode")) {
      log("Blocking speech due to active voice process:", text);
      if (cb) cb();
      return;
    }
    
    log("Speaking:", text);
    isSpeaking = true;
    isSystemSpeaking = true;
    lastSpokenText = text.toLowerCase();
    speechStartTime = Date.now();
    
    if (globalRec && voiceModeActive) {
      try {
        globalRec.stop();
        log("Stopped recognition during speech");
      } catch (e) {
        log("Error stopping rec during speech:", e);
      }
    }
    
    window.speechSynthesis.cancel();
    
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-IN";
    u.rate = 0.9;
    u.volume = 1.0;
    
    let recognitionRestarted = false;
    
    u.onend = () => { 
      log("Speech finished:", text);
      isSpeaking = false;
      
      setTimeout(() => {
        isSystemSpeaking = false;
        
        if (voiceModeActive && globalRec && !recognitionRestarted) {
          setTimeout(() => {
            try {
              if (voiceModeActive && !isSpeaking) {
                globalRec.start();
                log("Restarted recognition after speech");
                recognitionRestarted = true;
              }
            } catch (e) {
              if (e.name === 'InvalidStateError' && e.message.includes('already started')) {
                log("Recognition already running, no need to restart");
              } else {
                log("Error restarting rec after speech:", e);
              }
            }
          }, 2000);
        }
      }, 1000);
      
      if (cb) cb(); 
    };
    
    u.onerror = (e) => { 
      log("Speech error:", e); 
      isSpeaking = false;
      isSystemSpeaking = false;
      
      if (voiceModeActive && globalRec && !recognitionRestarted) {
        setTimeout(() => {
          try {
            if (voiceModeActive && !isSpeaking) {
              globalRec.start();
              log("Restarted recognition after speech error");
              recognitionRestarted = true;
            }
          } catch (e) {
            if (e.name === 'InvalidStateError' && e.message.includes('already started')) {
              log("Recognition already running, no need to restart");
            } else {
              log("Error restarting rec after speech error:", e);
            }
          }
        }, 2000);
      }
      
      if (cb) cb(); 
    };
    
    setTimeout(() => {
      window.speechSynthesis.speak(u);
    }, 300);
  }

  function showSpeechFeedback(text) {
    const speechFeedback = document.getElementById("speech-feedback");
    if (!speechFeedback) return;
    speechFeedback.textContent = text;
    speechFeedback.style.display = "block";
    clearTimeout(speechFeedback._t);
    speechFeedback._t = setTimeout(() => { 
      speechFeedback.style.display = "none"; 
    }, 4000);
    log("Feedback:", text);
  }

  function isLikelyTTS(text) {
    const trimmedText = text.toLowerCase().trim();
    const now = Date.now();
    
    if (isSystemSpeaking && now - speechStartTime < 5000) {
        const similarity = calculateSimilarity(trimmedText, lastSpokenText);
        if (similarity > 0.7) {
            log("Blocking likely feedback loop:", trimmedText, "similar to", lastSpokenText);
            return true;
        }
    }
    
    if (TTS_PHRASES_TO_FILTER.some(phrase => 
        trimmedText === phrase.toLowerCase())) {
        log("Filtered exact TTS phrase:", trimmedText);
        return true;
    }
    
    const essentialCommands = [
        'voice login', 'voice register', 'voice registration',
        'open community', 'open jobs', 'open map', 'go home',
        'read page', 'pause', 'resume', 'stop', 'help',
        'disable voice', 'stop voice', 'login', 'register',
        'view profile', 'show profile', 'my profile', 'edit profile', 'voice edit',
        'profile', 'open schemes', 'open government schemes',
        'open learning', 'open learning resources', 'open resources'
    ];
    
    if (essentialCommands.some(command => 
        trimmedText.includes(command.toLowerCase()))) {
        log("Allowing essential command:", trimmedText);
        return false;
    }
    
    return false;
  }

  function calculateSimilarity(text1, text2) {
    const words1 = text1.split(/\s+/);
    const words2 = text2.split(/\s+/);
    
    const commonWords = words1.filter(word => 
      words2.some(w2 => w2.includes(word) || word.includes(w2))
    );
    
    return commonWords.length / Math.max(words1.length, words2.length);
  }

  function isValidCommand(text) {
    if (!text || text.trim().length === 0) {
        return false;
    }

    const trimmedText = text.trim().toLowerCase();
    const now = Date.now();
    
    if (isSpeaking || isSystemSpeaking) {
        log("Ignoring input during system speech:", trimmedText);
        return false;
    }

    if (now - lastCommandTime < COMMAND_COOLDOWN) {
        log("Command too soon, ignoring:", trimmedText);
        consecutiveNoise++;
        return false;
    }

    const essentialCommands = [
        'voice login', 'voice register', 'voice registration',
        'open community', 'open jobs', 'open map', 'go home',
        'read page', 'pause', 'resume', 'stop', 'help',
        'disable voice', 'stop voice', 'login', 'register',
        'view profile', 'show profile', 'my profile', 'edit profile', 'voice edit',
        'profile', 'open schemes', 'open government schemes',
        'open learning', 'open learning resources', 'open resources'
    ];
    
    if (essentialCommands.some(command => trimmedText.includes(command))) {
        log("Allowing essential command:", trimmedText);
        consecutiveNoise = 0;
        lastCommandTime = now;
        return true;
    }

    if (isLikelyTTS(trimmedText)) {
        consecutiveNoise++;
        return false;
    }

    if (trimmedText.length > 2) {
        consecutiveNoise = 0;
        lastCommandTime = now;
        return true;
    }

    consecutiveNoise++;
    return false;
  }

  function setupPasswordVisibility() {
    document.querySelectorAll('.toggle-password').forEach(button => {
      button.addEventListener('click', function() {
        let passwordField = this.previousElementSibling;
        
        if (!passwordField || (passwordField.type !== 'password' && passwordField.type !== 'text')) {
          passwordField = this.parentElement.querySelector('input[type="password"], input[type="text"], input#password');
        }
        
        if (!passwordField) return;
        
        const newType = passwordField.type === 'password' ? 'text' : 'password';
        passwordField.type = newType;
        
        this.textContent = newType === 'password' ? '👁️' : '👁️‍🗨️';
        this.setAttribute('aria-label', newType === 'password' ? 'Show password' : 'Hide password');
      });
    });
  }

  function startReading() {
    log("Starting to read page");
    stopReading();
    
    const mainContent = document.getElementById("main-content");
    let text = "";
    
    if (mainContent) {
      text = mainContent.innerText || mainContent.textContent;
    } else {
      const clone = document.body.cloneNode(true);
      const elementsToRemove = clone.querySelectorAll('nav, footer, .accessibility-bar, #speech-feedback');
      elementsToRemove.forEach(el => el.remove());
      text = clone.innerText || clone.textContent;
    }
    
    if (!text || text.trim().length === 0) {
      text = document.body.innerText || document.body.textContent;
    }
    
    if (!text) {
      speak("No content available to read.");
      return;
    }
    
    text = text.replace(/\s+/g, ' ').trim();
    
    const demoText = text.length > 500 ? text.substring(0, 500) + "..." : text;
    const utterance = new SpeechSynthesisUtterance(demoText);
    utterance.lang = "en-IN";
    utterance.rate = 1.0;
    
    utterance.onend = () => {
      log("Reading finished");
      isReading = false;
      isPaused = false;
    };
    
    utterance.onerror = (e) => {
      log("Reading error:", e);
      isReading = false;
      isPaused = false;
    };
    
    window.speechSynthesis.speak(utterance);
    isReading = true;
    isPaused = false;
    showSpeechFeedback("Reading page content");
  }

  function pauseReading() { 
    if (isReading && !isPaused) { 
      speechSynthesis.pause(); 
      isPaused = true; 
      showSpeechFeedback("Reading paused");
    } 
  }

  function resumeReading() { 
    if (isReading && isPaused) { 
      speechSynthesis.resume(); 
      isPaused = false; 
      showSpeechFeedback("Resuming reading");
    } 
  }

  function stopReading() { 
    speechSynthesis.cancel(); 
    isReading = false; 
    isPaused = false; 
  }

  function openLoginModal() {
    const modal = document.getElementById("login-modal");
    if (modal) {
      modal.style.display = "block";
      speak("Login window opened.");
    }
  }

  function closeLoginModal() {
    const modal = document.getElementById("login-modal");
    if (modal) {
      modal.style.display = "none";
      
      if (typeof window.stopVoiceLogin === "function") {
        window.stopVoiceLogin();
      }
    }
  }

  function handleLoginFormSubmission(e) {
    e.preventDefault();
    
    const formData = {
        email: document.getElementById('username').value,
        password: document.getElementById('password').value
    };

    const submitBtn = document.querySelector('#login-form button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Logging in...';
    submitBtn.disabled = true;

    setTimeout(() => {
      if (formData.email && formData.password) {
        speak("Login successful! Welcome back.");
        showSpeechFeedback("Login successful!");
        setTimeout(() => {
          closeLoginModal();
        }, 2000);
      } else {
        speak("Login failed. Please check your credentials.");
        showSpeechFeedback("Login failed.");
      }
      submitBtn.textContent = originalText;
      submitBtn.disabled = false;
    }, 2000);
  }

  function submitVoiceLogin(email, password) {
    log("Voice login submission received:", email, password);
    
    // Show immediate feedback
    showSpeechFeedback("Logging in...");
    
    setTimeout(() => {
      if (email && password) {
        speak("Voice login successful! Welcome back.", () => {
          showSpeechFeedback("Login successful!");
          
          // Close login modal
          closeLoginModal();
          
          // Update UI for logged in state
          if (typeof window.updateUIForLogin === "function") {
            const user = {
              email: email,
              fullname: email.split('@')[0].replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase()),
              jobtitle: 'Software Developer',
              about: 'Passionate about creating accessible technology for everyone.',
              phone: '+1 (555) 123-4567',
              location: 'New York, USA',
              education: 'bachelors',
              disabilities: ['visual'],
              jobSeeking: 'active',
              skills: ['JavaScript', 'React', 'Accessibility', 'Web Development'],
              experience: '5+ years in web development with focus on accessibility',
              posts: 12,
              connections: 45,
              profileViews: 128
            };
            window.updateUIForLogin(user);
          }
          
          // End voice login
          if (typeof window.endVoiceLogin === "function") {
            window.endVoiceLogin();
          }
          
          // Restart main voice mode
          setTimeout(() => {
            startVoiceMode();
          }, 3000);
        });
      } else {
        speak("Voice login failed. Please check your credentials and try again.", () => {
          showSpeechFeedback("Login failed");
          
          // Restart voice login for retry
          if (typeof window.startVoiceLogin === "function") {
            setTimeout(() => {
              window.startVoiceLogin();
            }, 3000);
          }
        });
      }
    }, 2000);
  }

  function getCurrentPage() {
    const path = window.location.pathname;
    if (path.includes('register.html')) return 'register';
    if (path.includes('community.html')) return 'community';
    if (path.includes('jobs.html')) return 'jobs';
    if (path.includes('map.html')) return 'map';
    if (path.includes('profile.html')) return 'profile';
    if (path.includes('edit-profile.html')) return 'edit-profile';
    if (path.includes('schemes.html')) return 'schemes';
    if (path.includes('learning.html') || path.includes('resources.html')) return 'learning';
    return 'home';
  }

  function createRecognizer() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    const r = new SR();
    r.lang = "en-IN";
    r.interimResults = false;
    r.continuous = false;
    return r;
  }

  function handleVoiceCommand(text) {
    log("Processing voice command:", text);
    
    const currentPage = getCurrentPage();
    const currentUser = getCurrentUser();
    const trimmedText = text.trim().toLowerCase();
    
    // VOICE REGISTER COMMAND - Process this first
    if (trimmedText.includes("voice register") || trimmedText.includes("voice registration")) {
        log("Voice register command detected - navigating to register page");
        
        stopVoiceMode(() => {
            speak("Taking you to registration page with voice registration.", () => {
                // Set flag for auto-start
                localStorage.setItem('voiceRegisterMode', 'auto');
                
                // Navigate to register page
                setTimeout(() => {
                    window.location.href = "pages/register.html";
                }, 1500);
            });
        });
        return true;
    }
    
    // Block voice edit commands on login/register pages
    if ((trimmedText.includes('voice edit') || trimmedText.includes('edit profile') || trimmedText.includes('view profile')) && 
        (currentPage === 'register' || currentPage === 'home')) {
        speak("Voice profile editing is only available on the profile page. Please navigate to your profile first.");
        return true;
    }
    
    if (window.registrationActive) {
        log("Voice registration active, blocking ALL commands:", text);
        speak("Voice registration is in progress. Say 'cancel' to stop registration.");
        return true;
    }
    
    if (window.voiceEditActive) {
        log("Voice edit active, blocking ALL commands:", text);
        speak("Voice edit is in progress. Say 'cancel' to stop editing.");
        return true;
    }
    
    if (window.voiceLoginActive) {
        log("Voice login active, blocking ALL commands:", text);
        speak("Voice login is in progress. Say 'cancel' to stop login.");
        return true;
    }
    
    if (!isValidCommand(text)) {
        return true;
    }
    
    log(`Checking command: "${trimmedText}" on page: ${currentPage}, User logged in: ${!!currentUser}`);
    
    // PROFILE COMMANDS - Available on all pages when logged in
    if (trimmedText.includes("profile")) {
        // Check if user is logged in
        if (currentUser) {
            if (trimmedText.includes("view") || trimmedText.includes("show") || trimmedText.includes("my")) {
                speak("Opening your profile.");
                stopVoiceMode(() => {
                    setTimeout(() => {
                        window.location.href = "pages/profile.html";
                    }, 1000);
                });
                return true;
            } else if (trimmedText.includes("edit")) {
                speak("Taking you to profile page for editing.");
                stopVoiceMode(() => {
                    setTimeout(() => {
                        window.location.href = "pages/profile.html";
                    }, 1000);
                });
                return true;
            } else {
                // Just "profile" command
                speak("Opening your profile.");
                stopVoiceMode(() => {
                    setTimeout(() => {
                        window.location.href = "pages/profile.html";
                    }, 1000);
                });
                return true;
            }
        } else {
            speak("Please login first to view your profile. Say 'voice login' or 'login' to sign in.");
            return true;
        }
    }
    
    // VIEW PROFILE COMMAND - Available on all pages when logged in
    if (trimmedText.includes("view profile") || trimmedText.includes("show profile") || trimmedText.includes("my profile")) {
        // Check if user is logged in
        if (currentUser) {
            speak("Opening your profile.");
            stopVoiceMode(() => {
                setTimeout(() => {
                    window.location.href = "pages/profile.html";
                }, 1000);
            });
        } else {
            speak("Please login first to view your profile. Say 'voice login' or 'login' to sign in.");
        }
        return true;
    }
    
    // VOICE EDIT COMMANDS - Only available on profile pages
    if (trimmedText.includes("edit profile") || trimmedText.includes("voice edit")) {
        // Check if user is logged in
        if (!currentUser) {
            speak("Please login first to edit your profile. Say 'voice login' or 'login' to sign in.");
            return true;
        }
        
        // If already on profile page, start voice edit
        if (currentPage === 'profile' || currentPage === 'edit-profile') {
            log("Edit profile command detected on profile page");
            
            stopVoiceMode(() => {
                speak("Starting voice edit mode.", () => {
                    setTimeout(() => {
                        if (typeof window.startVoiceEdit === "function") {
                            window.voiceEditActive = true;
                            window.startVoiceEdit();
                        } else {
                            speak("Voice edit feature not available.");
                            setTimeout(() => startVoiceMode(), 3000);
                        }
                    }, 1000);
                });
            });
        } else {
            // Navigate to profile page first
            speak("Taking you to profile page for editing.");
            stopVoiceMode(() => {
                setTimeout(() => {
                    window.location.href = "pages/profile.html";
                }, 1000);
            });
        }
        return true;
    }
    
    if (trimmedText.includes("voice login")) {
        log("Voice login command detected");
        
        stopVoiceMode(() => {
            speak("Starting voice login.", () => {
                setTimeout(() => {
                    if (typeof window.startVoiceLogin === "function") {
                        window.startVoiceLogin();
                    } else {
                        speak("Voice login not available. Opening login form.");
                        openLoginModal();
                        setTimeout(() => startVoiceMode(), 3000);
                    }
                }, 1000);
            });
        });
        return true;
    }
    
    if (trimmedText.includes("login")) {
        stopVoiceMode(() => {
            speak("Opening login form.", () => {
                openLoginModal();
                setTimeout(() => startVoiceMode(), 2000);
            });
        });
        return true;
    }
    
    if (trimmedText.includes("register")) {
        speak("Taking you to registration page.");
        stopVoiceMode(() => {
            setTimeout(() => {
                window.location.href = "pages/register.html";
            }, 1000);
        });
        return true;
    }
    
    if (trimmedText.includes("open community")) {
        speak("Opening community page.");
        window.location.href = "pages/community.html";
        return true;
    }
    
    if (trimmedText.includes("open jobs")) {
        speak("Opening jobs page.");
        window.location.href = "pages/jobs.html";
        return true;
    }
    
    if (trimmedText.includes("open map")) {
        speak("Opening accessibility map.");
        window.location.href = "pages/map.html";
        return true;
    }
    
    // NEW: Open Government Schemes command
    if (trimmedText.includes("open schemes") || trimmedText.includes("open government schemes")) {
        speak("Opening government schemes page.");
        window.location.href = "pages/schemes.html";
        return true;
    }
    
    // NEW: Open Learning Resources commands
    if (trimmedText.includes("open learning") || trimmedText.includes("open learning resources") || trimmedText.includes("open resources")) {
        speak("Opening learning resources page.");
        window.location.href = "pages/learning.html";
        return true;
    }
    
    if (trimmedText.includes("go home")) {
        speak("Going to home page.");
        window.location.href = "../index.html";
        return true;
    }
    
    if (trimmedText.includes("read page") || trimmedText.includes("read aloud")) {
        speak("Reading page content.");
        startReading();
        return true;
    }
    
    if (trimmedText.includes("pause")) {
        speak("Pausing reading.");
        pauseReading();
        return true;
    }
    
    if (trimmedText.includes("resume")) {
        speak("Resuming reading.");
        resumeReading();
        return true;
    }
    
    if (trimmedText.includes("stop reading") || trimmedText.includes("stop")) {
        speak("Stopping reading.");
        stopReading();
        return true;
    }
    
    if (trimmedText.includes("help") || trimmedText.includes("commands")) {
        let helpText = "Available commands: ";
        
        if (currentUser) {
            helpText += "Profile, View Profile, Edit Profile, ";
        } else {
            helpText += "Login, Voice Login, Register, ";
        }
        
        helpText += "Open Community, Open Jobs, Open Map, Open Schemes, Open Learning Resources, Go Home, Read Page, Pause, Resume, Stop Reading, Disable Voice.";
        
        speak(helpText);
        return true;
    }
    
    if (trimmedText.includes("disable voice") || trimmedText.includes("stop voice")) {
        speak("Voice commands disabled.");
        stopVoiceMode();
        return true;
    }
    
    speak("Command not recognized. Say 'help' for available commands.");
    return true;
  }

  function startVoiceMode() {
    if (voiceModeActive) return;
    
    const r = createRecognizer();
    if (!r) {
      speak("Speech recognition not available in this browser.");
      return;
    }
    
    globalRec = r;
    voiceModeActive = true;
    consecutiveNoise = 0;
    isSystemSpeaking = false;
    
    const voiceCmdBtn = document.getElementById("voice-command-toggle");
    if (voiceCmdBtn) {
      voiceCmdBtn.textContent = "🎤 Voice Active";
      voiceCmdBtn.style.backgroundColor = "#4CAF50";
    }
    
    speak("Voice commands are now active. Say 'help' to see available commands.");
    showSpeechFeedback("Voice mode active - Say 'help' for commands");

    r.onresult = (ev) => {
      if (!voiceModeActive || isSpeaking || isSystemSpeaking) {
        log("Ignoring input during speech");
        return;
      }
      
      const text = ev.results[0][0].transcript.toLowerCase().trim();
      
      log(`Voice command received: "${text}"`);
      
      handleVoiceCommand(text);
    };

    r.onend = () => {
      log("Voice recognition ended");
      if (voiceModeActive && !isSpeaking && !isSystemSpeaking) {
        setTimeout(() => {
          try { 
            if (voiceModeActive && !isSpeaking && !isSystemSpeaking) {
              r.start(); 
              log("Voice recognition restarted");
            }
          } catch (e) { 
            if (e.name === 'InvalidStateError' && e.message.includes('already started')) {
              log("Recognition already running, no need to restart");
            } else {
              log("Voice restart error:", e);
            }
          }
        }, 1000);
      }
    };

    r.onerror = (evt) => {
      log("Recognition error:", evt.error);
      
      const nonFatalErrors = ['no-speech', 'audio-capture', 'network'];
      if (nonFatalErrors.includes(evt.error)) {
        log("Non-fatal error, continuing:", evt.error);
        return;
      }
      
      if (evt.error === "not-allowed") {
        showSpeechFeedback("Microphone access denied");
        stopVoiceMode();
      }
    };

    try { 
      r.start(); 
      log("Voice recognition started");
    } catch (e) { 
      log("Voice start error:", e);
      stopVoiceMode();
    }
  }

  function stopVoiceMode(cb) {
    voiceModeActive = false;
    consecutiveNoise = 0;
    isSystemSpeaking = false;
    
    const voiceCmdBtn = document.getElementById("voice-command-toggle");
    if (voiceCmdBtn) {
      voiceCmdBtn.textContent = "🎤 Voice Commands";
      voiceCmdBtn.style.backgroundColor = "";
    }
    
    if (globalRec) {
      try { 
        globalRec.onend = null;
        globalRec.stop(); 
      } catch (e) { 
        log("Stop error:", e); 
      }
      globalRec = null;
    }
    
    showSpeechFeedback("Voice mode stopped");
    if (cb) setTimeout(cb, 500);
  }

  function setupEventListeners() {
    const loginBtn = document.getElementById("login-btn");
    if (loginBtn) {
      loginBtn.addEventListener("click", openLoginModal);
    }
    
    document.querySelector(".close-modal")?.addEventListener("click", closeLoginModal);
    
    window.addEventListener("click", (e) => { 
      const modal = document.getElementById("login-modal");
      if (e.target === modal) closeLoginModal();
    });

    const fontBtn = document.getElementById("font-toggle");
    if (fontBtn) {
      fontBtn.addEventListener("click", () => {
        document.body.classList.toggle("dyslexic-font");
        const on = document.body.classList.contains("dyslexic-font");
        speak(on ? "Dyslexic font enabled" : "Dyslexic font disabled");
      });
    }

    const contrastBtn = document.getElementById("high-contrast-toggle");
    if (contrastBtn) {
      contrastBtn.addEventListener("click", () => {
        document.body.classList.toggle("high-contrast");
        const on = document.body.classList.contains("high-contrast");
        speak(on ? "High contrast enabled" : "High contrast disabled");
      });
    }

    const readBtn = document.getElementById("read-aloud-toggle");
    if (readBtn) readBtn.addEventListener("click", startReading);
    
    const pauseBtn = document.getElementById("pause-read");
    if (pauseBtn) pauseBtn.addEventListener("click", pauseReading);
    
    const resumeBtn = document.getElementById("resume-read");
    if (resumeBtn) resumeBtn.addEventListener("click", resumeReading);

    const registerBtn = document.getElementById("register-btn");
    if (registerBtn) {
      registerBtn.addEventListener("click", () => {
        localStorage.setItem('voiceRegisterMode', 'manual');
        if (typeof window.stopVoiceMode === "function") {
          window.stopVoiceMode();
        }
        window.location.href = "pages/register.html";
      });
    }

    const voiceLoginBtn = document.getElementById("speech-login");
    if (voiceLoginBtn) {
      voiceLoginBtn.addEventListener("click", () => {
        if (typeof window.startVoiceLogin === "function") {
          stopVoiceMode(() => {
            speak("Starting voice login.");
            setTimeout(() => window.startVoiceLogin(), 1000);
          });
        }
      });
    }

    const voiceCmdBtn = document.getElementById("voice-command-toggle");
    if (voiceCmdBtn) {
      voiceCmdBtn.addEventListener("click", () => {
        if (!voiceModeActive) {
          startVoiceMode();
        } else {
          stopVoiceMode(() => {
            speak("Voice commands disabled.");
          });
        }
      });
    }

    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', handleLoginFormSubmission);
    }

    setupPasswordVisibility();
  }

  document.addEventListener("keydown", (e) => {
    // Only handle spacebar
    if (e.code !== "Space") return;
    
    // Don't trigger if user is typing in input fields
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    log(`Spacebar pressed: ${spacebarState.count + 1} times`);
    
    spacebarState.count++;
    
    // Clear existing timeout
    if (spacebarState.timeout) {
        clearTimeout(spacebarState.timeout);
    }
    
    // Set new timeout to detect double press
    spacebarState.timeout = setTimeout(() => {
        if (spacebarState.count === 1) {
            log("Single spacebar - toggling read aloud");
            if (!isReading) {
                speak("Reading page");
                startReading();
            } else if (!isPaused) {
                speak("Pausing reading");
                pauseReading();
            } else {
                speak("Resuming reading");
                resumeReading();
            }
        } else if (spacebarState.count >= 2) {
            log("Double spacebar - toggling voice mode");
            if (!voiceModeActive) {
                speak("Voice commands activated");
                startVoiceMode();
            } else {
                speak("Voice commands deactivated");
                stopVoiceMode();
            }
        }
        // Reset counter
        spacebarState.count = 0;
    }, 300);
  });

  function initialize() {
    log("Initializing main.js");
    setupEventListeners();
    
    const isRegisterPage = window.location.pathname.includes('register.html');
    
    setTimeout(() => {
        if (!isRegisterPage) {
            speak("AccessAbility ready. Press spacebar once for read aloud, twice for voice commands.");
        } else {
            speak("Registration page ready. Voice registration will start automatically if enabled.");
        }
    }, 2000);
    
    showSpeechFeedback("Press spacebar for controls");
    
    // Start voice mode automatically on non-register pages
    setTimeout(() => {
        if (!voiceModeActive && !isRegisterPage) {
            log("Auto-starting voice mode");
            startVoiceMode();
        }
    }, 4000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    setTimeout(initialize, 100);
  }

  window.startVoiceMode = startVoiceMode;
  window.stopVoiceMode = stopVoiceMode;
  window.submitVoiceLogin = submitVoiceLogin;
  window.closeLoginModal = closeLoginModal;

  log("main.js loaded - Fixed voice feedback loop and page-specific commands");
})();
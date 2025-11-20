// voice-register.js — Fixed with 10-second pauses and no voice mode conflict
(() => {
  const DEBUG = true;
  function log(...args) { if (DEBUG) console.log("🎤 REGISTER:", ...args); }

  let registerRec = null;
  let active = false;
  let step = 0;
  let isListening = false;
  let isSpeaking = false;
  let consecutiveNoise = 0;
  let lastInputTime = 0;
  let confirmationTimeout = null;
  const INPUT_COOLDOWN = 800;
  const AUTO_CONFIRM_DELAY = 10000; // 10 seconds auto-confirm

  // Registration data
  window.registrationData = {
    email: "",
    password: "",
    phone: "",
    disabilities: [],
    education: "",
    jobSeeking: ""
  };

  // Disabilities mapping
  const disabilitiesMap = {
    'visual': 'Visual Impairment',
    'hearing': 'Hearing Impairment', 
    'mobility': 'Mobility Impairment',
    'cognitive': 'Cognitive Disability',
    'speech': 'Speech Disability',
    'autism': 'Autism Spectrum',
    'none': 'No Disability',
    'other': 'Other'
  };

  // Education mapping
  const educationMap = {
    'highschool': 'High School',
    'diploma': 'Diploma',
    'bachelors': "Bachelor's Degree",
    'masters': "Master's Degree", 
    'phd': 'PhD',
    'other': 'Other'
  };

  // AUTO-START FUNCTIONALITY - ADDED
  function checkAutoStart() {
    const urlParams = new URLSearchParams(window.location.search);
    const voiceParam = urlParams.get('voice');
    const hashVoice = window.location.hash === '#voice-register';
    const storageVoice = localStorage.getItem('voiceRegisterMode');
    
    log("Auto-start check - URL param:", voiceParam, "Hash:", hashVoice, "Storage:", storageVoice);
    
    if (voiceParam === 'true' || hashVoice || storageVoice === 'auto') {
      log('Auto-starting voice registration');
      
      // Clear the flags
      localStorage.removeItem('voiceRegisterMode');
      if (hashVoice) {
        history.replaceState(null, null, window.location.pathname + window.location.search);
      }
      
      // Start voice registration after delay
      setTimeout(() => {
        if (!active) {
          startVoiceRegister();
        }
      }, 2000);
      return true;
    }
    return false;
  }

  function speak(text, cb) {
    if (window.speechSynthesis) {
      stopRecognitionTemporarily();
      
      // Cancel any ongoing speech to prevent conflicts
      window.speechSynthesis.cancel();
      
      // Small delay to ensure clean speech start
      setTimeout(() => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-IN";
        u.rate = 0.8;
        u.onend = () => { 
          log("Speech finished:", text);
          isSpeaking = false;
          setTimeout(() => {
            if (active && !isSpeaking) {
              safeStartRecognition();
            }
          }, 1000);
          if (cb) cb(); 
        };
        u.onerror = (e) => { 
          log("Speech error:", e); 
          isSpeaking = false;
          setTimeout(() => {
            if (active && !isSpeaking) {
              safeStartRecognition();
            }
          }, 1000);
          if (cb) cb(); 
        };
        isSpeaking = true;
        window.speechSynthesis.speak(u);
      }, 200);
    }
  }

  function stopRecognitionTemporarily() {
    if (registerRec && isListening) {
      try {
        registerRec.stop();
        isListening = false;
        log("Stopped recognition for TTS");
      } catch (e) {
        log("Error stopping recognition for TTS:", e);
      }
    }
  }

  function showVoiceRegisterStatus() {
    const voiceStatus = document.getElementById("voice-register-status");
    if (voiceStatus) {
      voiceStatus.style.display = "block";
    }
  }

  function hideVoiceRegisterStatus() {
    const voiceStatus = document.getElementById("voice-register-status");
    if (voiceStatus) {
      voiceStatus.style.display = "none";
    }
  }

  function updatePreview() {
    const previewEmail = document.getElementById("preview-register-email");
    const previewPassword = document.getElementById("preview-register-password");
    const previewPhone = document.getElementById("preview-phone");
    const previewDisabilities = document.getElementById("preview-disabilities");
    const previewEducation = document.getElementById("preview-education");
    const previewJobStatus = document.getElementById("preview-job-status");

    if (previewEmail) previewEmail.textContent = window.registrationData.email || "-";
    if (previewPassword) previewPassword.textContent = window.registrationData.password ? "•••••" : "-";
    if (previewPhone) previewPhone.textContent = window.registrationData.phone || "-";
    if (previewDisabilities) previewDisabilities.textContent = window.registrationData.disabilities.length > 0 ? 
      window.registrationData.disabilities.map(d => disabilitiesMap[d] || d).join(', ') : "-";
    if (previewEducation) previewEducation.textContent = window.registrationData.education ? 
      educationMap[window.registrationData.education] || window.registrationData.education : "-";
    if (previewJobStatus) previewJobStatus.textContent = window.registrationData.jobSeeking ? 
      (window.registrationData.jobSeeking === 'yes' ? 'Yes' : 'No') : "-";
  }

  function updateFormFields() {
    const emailField = document.getElementById("register-email");
    const passwordField = document.getElementById("register-password");
    const phoneField = document.getElementById("phone");
    const disabilitiesField = document.getElementById("disabilities");
    const educationField = document.getElementById("education");
    const jobSeekingFields = document.querySelectorAll('input[name="job-seeking"]');

    if (emailField) emailField.value = window.registrationData.email;
    if (passwordField) passwordField.value = window.registrationData.password;
    if (phoneField) phoneField.value = window.registrationData.phone;

    // Update disabilities multi-select
    if (disabilitiesField) {
      Array.from(disabilitiesField.options).forEach(option => {
        option.selected = window.registrationData.disabilities.includes(option.value);
      });
    }

    // Update education
    if (educationField) educationField.value = window.registrationData.education;

    // Update job seeking radio buttons
    jobSeekingFields.forEach(radio => {
      radio.checked = radio.value === window.registrationData.jobSeeking;
    });

    updatePreview();
  }

  function processEmailInput(spokenText) {
    log("Processing email input:", spokenText);
    
    if (spokenText.includes(' ')) {
      const letters = spokenText.split(' ').filter(letter => letter.length === 1);
      if (letters.length > 0) {
        return letters.join('') + "@gmail.com";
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
    return username + "@gmail.com";
  }

  function processPhoneInput(spokenText) {
    return spokenText.replace(/\D/g, "");
  }

  function processDisabilitiesInput(spokenText) {
    const text = spokenText.toLowerCase();
    const disabilities = [];
    
    // Map spoken words to disability codes
    if (text.includes('visual') || text.includes('see') || text.includes('blind') || text.includes('vision')) 
      disabilities.push('visual');
    if (text.includes('hearing') || text.includes('deaf') || text.includes('hear') || text.includes('ear')) 
      disabilities.push('hearing');
    if (text.includes('mobility') || text.includes('move') || text.includes('wheelchair') || text.includes('walk')) 
      disabilities.push('mobility');
    if (text.includes('cognitive') || text.includes('think') || text.includes('memory') || text.includes('learn')) 
      disabilities.push('cognitive');
    if (text.includes('speech') || text.includes('talk') || text.includes('speak') || text.includes('communicat')) 
      disabilities.push('speech');
    if (text.includes('autism') || text.includes('autistic') || text.includes('asd')) 
      disabilities.push('autism');
    if (text.includes('none') || text.includes('no disability') || text.includes('not disabled')) 
      disabilities.push('none');
    if (text.includes('other') || text.includes('something else') || text.includes('different')) 
      disabilities.push('other');
    
    return disabilities;
  }

  function processEducationInput(spokenText) {
    const text = spokenText.toLowerCase();
    if (text.includes('high school') || text.includes('school')) return 'highschool';
    if (text.includes('diploma')) return 'diploma';
    if (text.includes('bachelor') || text.includes('undergraduate') || text.includes('college')) return 'bachelors';
    if (text.includes('master') || text.includes('postgraduate')) return 'masters';
    if (text.includes('phd') || text.includes('doctorate') || text.includes('doctoral')) return 'phd';
    if (text.includes('other')) return 'other';
    return '';
  }

  function processJobSeekingInput(spokenText) {
    const text = spokenText.toLowerCase();
    if (text.includes('yes') || text.includes('looking') || text.includes('searching') || text.includes('seek')) return 'yes';
    if (text.includes('no') || text.includes('not') || text.includes('employed') || text.includes('working')) return 'no';
    return '';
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

  function clearConfirmationTimeout() {
    if (confirmationTimeout) {
      clearTimeout(confirmationTimeout);
      confirmationTimeout = null;
    }
  }

  function setupAutoConfirm(nextStepCallback, repeatStepCallback) {
    clearConfirmationTimeout();
    
    confirmationTimeout = setTimeout(() => {
      log("Auto-confirming after 10 second timeout");
      if (active && !isSpeaking) {
        speak("Continuing automatically...", () => {
          nextStepCallback();
        });
      }
    }, AUTO_CONFIRM_DELAY);
  }

  // Improved content-based validation
  function isValidInput(text) {
    if (!text || text.trim().length === 0) {
      return false;
    }

    const trimmedText = text.trim().toLowerCase();
    
    // Rate limiting only
    const now = Date.now();
    if (now - lastInputTime < INPUT_COOLDOWN) {
      log("Input too soon, ignoring:", trimmedText);
      return false;
    }

    // Always allow basic confirmation commands during registration
    const basicCommands = ['yes', 'no', 'correct', 'wrong', 'cancel', 'stop', 'help'];
    if (basicCommands.some(cmd => trimmedText.includes(cmd))) {
      lastInputTime = now;
      return true;
    }

    // Filter TTS phrases
    const ttsPhrases = [
      'email will be', 'is this correct', 'say yes to continue', 'say no to repeat',
      'email confirmed', 'now say your password', 'password set', 'ready to login',
      'welcome to voice registration', 'let\'s begin', 'please say your email',
      'password confirmed', 'phone number', 'registration complete',
      'now say your 10-digit phone number', 'are you currently seeking employment',
      'continuing', 'auto confirm', 'disabilities', 'education level', 'automatically'
    ];

    if (ttsPhrases.some(phrase => trimmedText.includes(phrase))) {
      log("Filtered TTS phrase:", trimmedText);
      return false;
    }

    // Filter obvious noise patterns only
    const noisePatterns = [
      /^[aeiou]+$/, // Only vowels
      /^[bcdfghjklmnpqrstvwxyz]+$/, // Only consonants
      /^(.)\1+$/, // Repeated single character
    ];

    if (noisePatterns.some(pattern => pattern.test(trimmedText))) {
      log("Filtered noise pattern:", trimmedText);
      return false;
    }

    // During registration steps, accept most input
    lastInputTime = now;
    return true;
  }

  function safeStartRecognition() {
    if (!active || isSpeaking) {
      return;
    }

    if (isListening) {
      return;
    }

    if (registerRec) {
      try {
        registerRec.stop();
      } catch (e) {}
      registerRec = null;
    }

    registerRec = createRecognizer();
    if (!registerRec) {
      speak("Speech recognition not available.");
      return;
    }

    registerRec.onresult = (ev) => {
      if (!active || isSpeaking) return;
      
      const text = ev.results[0][0].transcript.toLowerCase().trim();
      
      log(`Heard: "${text}" Step: ${step}`);
      
      // Clear auto-confirm timeout when user speaks
      clearConfirmationTimeout();
      
      // Process all inputs with improved validation
      if (isValidInput(text)) {
        handleTranscript(text);
      }
    };

    registerRec.onend = () => {
      log("Recognition ended");
      isListening = false;
      
      if (active && !isSpeaking) {
        setTimeout(() => {
          if (active && !isListening && !isSpeaking) {
            safeStartRecognition();
          }
        }, 1000);
      }
    };

    registerRec.onerror = (ev) => {
      log("Recognition error:", ev.error);
      isListening = false;
      
      if (active && !isSpeaking) {
        setTimeout(() => {
          if (active && !isListening && !isSpeaking) {
            safeStartRecognition();
          }
        }, 2000);
      }
    };

    try {
      registerRec.start();
      isListening = true;
      log("Recognition started");
    } catch (e) {
      log("Start error:", e);
      isListening = false;
    }
  }

  function handleTranscript(transcript) {
    if (isSpeaking) {
      return;
    }

    const trimmedText = transcript.trim().toLowerCase();

    // Only allow cancel and help commands during registration
    if (trimmedText.includes("cancel") || trimmedText.includes("stop")) {
      speak("Registration cancelled.");
      stopVoiceRegister();
      return;
    }

    if (trimmedText.includes("help")) {
      speak("Say your email, password, phone number, disabilities, education level, and job status. Say cancel to stop.");
      return;
    }

    switch(step) {
      case 1: // Email
        const email = processEmailInput(trimmedText);
        window.registrationData.email = email;
        updateFormFields();
        
        const usernamePart = email.split('@')[0];
        speak(`Email will be: ${usernamePart.split('').join(' ')}. Say "no" to repeat or wait 10 seconds to continue.`, () => {
          step = 1.5;
          setupAutoConfirm(
            () => { // Auto-confirm callback
              speak(`Email confirmed. Now say your password.`, () => {
                step = 2;
              });
            },
            () => { // Repeat callback
              speak("Please say your email username again.", () => {
                step = 1;
              });
            }
          );
        });
        break;

      case 1.5: // Email confirmation
        if (trimmedText.includes("no") || trimmedText.includes("wrong") || trimmedText.includes("incorrect")) {
          clearConfirmationTimeout();
          speak("Please say your email address again.", () => {
            step = 1;
          });
        } else {
          // Anything else or timeout is treated as confirmation
          clearConfirmationTimeout();
          speak(`Email confirmed. Now say your password.`, () => {
            step = 2;
          });
        }
        break;

      case 2: // Password
        let password = trimmedText.replace(/\s+/g, "");
        window.registrationData.password = password;
        updateFormFields();
        
        // UPDATED: Don't reveal password by default
        speak(`Password set. Say "no" to repeat or wait 10 seconds to continue.`, () => {
          step = 2.5;
          setupAutoConfirm(
            () => {
              speak(`Password confirmed. Now say your 10-digit phone number.`, () => {
                step = 3;
              });
            },
            () => {
              speak("Please say your password again.", () => {
                step = 2;
              });
            }
          );
        });
        break;

      case 2.5: // Password confirmation
        if (trimmedText.includes("no") || trimmedText.includes("wrong") || trimmedText.includes("incorrect")) {
          clearConfirmationTimeout();
          speak("Please say your password again.", () => {
            step = 2;
          });
        } else {
          clearConfirmationTimeout();
          speak(`Password confirmed. Now say your 10-digit phone number.`, () => {
            step = 3;
          });
        }
        break;

      case 3: // Phone
        const phone = processPhoneInput(trimmedText);
        window.registrationData.phone = phone;
        updateFormFields();
        
        speak(`Phone number: ${phone}. Say "no" to repeat or wait 10 seconds to continue.`, () => {
          step = 3.5;
          setupAutoConfirm(
            () => {
              speak(`Phone confirmed. Now please say your disabilities. Options are: visual impairment, hearing impairment, mobility impairment, cognitive disability, speech disability, autism spectrum, none, or other.`, () => {
                step = 4;
              });
            },
            () => {
              speak("Please say your phone number again.", () => {
                step = 3;
              });
            }
          );
        });
        break;

      case 3.5: // Phone confirmation
        if (trimmedText.includes("no") || trimmedText.includes("wrong") || trimmedText.includes("incorrect")) {
          clearConfirmationTimeout();
          speak("Please say your phone number again.", () => {
            step = 3;
          });
        } else {
          clearConfirmationTimeout();
          speak(`Phone confirmed. Now please say your disabilities. Options are: visual impairment, hearing impairment, mobility impairment, cognitive disability, speech disability, autism spectrum, none, or other.`, () => {
            step = 4;
          });
        }
        break;

      case 4: // Disabilities
        const disabilities = processDisabilitiesInput(trimmedText);
        if (disabilities.length > 0) {
          window.registrationData.disabilities = disabilities;
          updateFormFields();
          
          const disabilityNames = disabilities.map(d => disabilitiesMap[d] || d).join(', ');
          
          speak(`Disabilities: ${disabilityNames}. Say "no" to repeat or wait 10 seconds to continue.`, () => {
            step = 4.5;
            setupAutoConfirm(
              () => {
                speak(`Disabilities confirmed. Now say your highest education level. Options are: high school, diploma, bachelor's degree, master's degree, PhD, or other.`, () => {
                  step = 5;
                });
              },
              () => {
                speak("Please say your disabilities again.", () => {
                  step = 4;
                });
              }
            );
          });
        } else {
          speak("I didn't understand. Please say your disabilities from: visual impairment, hearing impairment, mobility impairment, cognitive disability, speech disability, autism spectrum, none, or other.");
        }
        break;

      case 4.5: // Disabilities confirmation
        if (trimmedText.includes("no") || trimmedText.includes("wrong") || trimmedText.includes("incorrect")) {
          clearConfirmationTimeout();
          speak("Please say your disabilities again.", () => {
            step = 4;
          });
        } else {
          clearConfirmationTimeout();
          speak(`Disabilities confirmed. Now say your highest education level. Options are: high school, diploma, bachelor's degree, master's degree, PhD, or other.`, () => {
            step = 5;
          });
        }
        break;

      case 5: // Education
        const education = processEducationInput(trimmedText);
        if (education) {
          window.registrationData.education = education;
          updateFormFields();
          
          speak(`Education: ${educationMap[education]}. Say "no" to repeat or wait 10 seconds to continue.`, () => {
            step = 5.5;
            setupAutoConfirm(
              () => {
                speak(`Education confirmed. Are you currently seeking employment? Say "yes" or "no".`, () => {
                  step = 6;
                });
              },
              () => {
                speak("Please say your education level again.", () => {
                  step = 5;
                });
              }
            );
          });
        } else {
          speak("I didn't understand. Please say your education level like 'high school', 'bachelor's degree', 'master's degree', 'PhD', or 'other'.");
        }
        break;

      case 5.5: // Education confirmation
        if (trimmedText.includes("no") || trimmedText.includes("wrong") || trimmedText.includes("incorrect")) {
          clearConfirmationTimeout();
          speak("Please say your education level again.", () => {
            step = 5;
          });
        } else {
          clearConfirmationTimeout();
          speak(`Education confirmed. Are you currently seeking employment? Say "yes" or "no".`, () => {
            step = 6;
          });
        }
        break;

      case 6: // Job seeking
        const jobSeeking = processJobSeekingInput(trimmedText);
        if (jobSeeking) {
          window.registrationData.jobSeeking = jobSeeking;
          updateFormFields();
          
          speak(`Job seeking: ${jobSeeking === 'yes' ? 'Yes' : 'No'}. Say "no" to repeat or wait 10 seconds to complete registration.`, () => {
            step = 6.5;
            setupAutoConfirm(
              () => {
                speak("Registration complete! Submitting your information now.", () => {
                  if (typeof window.submitVoiceRegistration === "function") {
                    window.submitVoiceRegistration();
                  }
                  stopVoiceRegister();
                });
              },
              () => {
                speak("Please say your job seeking status again.", () => {
                  step = 6;
                });
              }
            );
          });
        } else {
          speak("Please say 'yes' if you are seeking employment or 'no' if you are not.");
        }
        break;

      case 6.5: // Final confirmation
        if (trimmedText.includes("no") || trimmedText.includes("wrong") || trimmedText.includes("incorrect")) {
          clearConfirmationTimeout();
          speak("Please say your job seeking status again.", () => {
            step = 6;
          });
        } else {
          clearConfirmationTimeout();
          speak("Registration complete! Submitting your information now.", () => {
            if (typeof window.submitVoiceRegistration === "function") {
              window.submitVoiceRegistration();
            }
            stopVoiceRegister();
          });
        }
        break;

      default:
        speak("Welcome to voice registration. Voice mode has been disabled. Let's begin. Please say your email address. You can spell it letter by letter if needed.", () => {
          step = 1;
        });
        break;
    }
  }

  function startVoiceRegister() {
    if (active) {
      speak("Voice registration is already active.");
      return;
    }
    
    log("Starting voice register");
    active = true;
    // Set global flag to block voice commands - IMPORTANT: This must be set
    window.registrationActive = true;
    consecutiveNoise = 0;
    lastInputTime = 0;
    showVoiceRegisterStatus();
    
    // Stop any main voice mode if it's running
    if (typeof window.stopVoiceMode === "function") {
      window.stopVoiceMode();
    }
    
    // Reset registration data
    window.registrationData = { 
      email: "", 
      password: "", 
      phone: "", 
      disabilities: [], 
      education: "", 
      jobSeeking: "" 
    };
    step = 0;
    updateFormFields();
    
    // Setup cancel button
    const cancelBtn = document.getElementById('cancel-voice-register');
    if (cancelBtn) {
      cancelBtn.onclick = stopVoiceRegister;
    }
    
    setTimeout(() => {
      speak("Welcome to voice registration. Voice mode has been disabled. Let's begin. Please say your email address. You can spell it letter by letter if needed.", () => {
        step = 1;
        setTimeout(() => {
          safeStartRecognition();
        }, 1500);
      });
    }, 1000);
  }

  function stopVoiceRegister() {
    log("Stopping voice register");
    active = false;
    // Clear global flag to allow voice commands
    window.registrationActive = false;
    isListening = false;
    consecutiveNoise = 0;
    lastInputTime = 0;
    clearConfirmationTimeout();
    
    if (registerRec) {
      try {
        registerRec.stop();
      } catch (e) {}
      registerRec = null;
    }
    
    hideVoiceRegisterStatus();
    
    // Restart main voice mode after registration
    setTimeout(() => {
      if (typeof window.startVoiceMode === "function") {
        window.startVoiceMode();
      }
    }, 2000);
  }

  function setupManualStart() {
    const voiceRegisterBtn = document.getElementById('speech-register');
    if (voiceRegisterBtn) {
      voiceRegisterBtn.addEventListener('click', startVoiceRegister);
    }
  }

  function initialize() {
    log("Initializing voice register");
    setupManualStart();
    
    // Check for auto-start - ADDED
    const autoStarted = checkAutoStart();
    
    if (!autoStarted) {
      log("No auto-start conditions met");
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    setTimeout(initialize, 100);
  }

  window.startVoiceRegister = startVoiceRegister;
  window.stopVoiceRegister = stopVoiceRegister;

  // Initialize registration active flag
  window.registrationActive = false;

  log("Voice register module loaded - Fixed with 10-second pauses and no voice mode conflict");
})();
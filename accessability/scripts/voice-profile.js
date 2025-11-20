// voice-profile.js — Voice editing for profile pages
(() => {
    const DEBUG = true;
    function log(...args) { if (DEBUG) console.log("🎤 PROFILE VOICE:", ...args); }

    let profileRec = null;
    let voiceEditActive = false;
    let isListening = false;
    let isSpeaking = false;
    let currentField = null;
    let lastInputTime = 0;
    const INPUT_COOLDOWN = 1000;

    // Field mapping for voice editing
    const fieldMap = {
        'name': 'edit-fullname',
        'full name': 'edit-fullname',
        'job title': 'edit-jobtitle',
        'title': 'edit-jobtitle',
        'about': 'edit-about',
        'about me': 'edit-about',
        'email': 'edit-email',
        'phone': 'edit-phone',
        'phone number': 'edit-phone',
        'location': 'edit-location',
        'education': 'edit-education',
        'skills': 'edit-skills',
        'experience': 'edit-experience',
        'work experience': 'edit-experience'
    };

    function speak(text, cb) {
        if (window.speechSynthesis) {
            stopRecognitionTemporarily();
            
            window.speechSynthesis.cancel();
            
            setTimeout(() => {
                const u = new SpeechSynthesisUtterance(text);
                u.lang = "en-IN";
                u.rate = 0.8;
                
                u.onend = () => { 
                    log("Speech finished:", text);
                    isSpeaking = false;
                    setTimeout(() => {
                        if (voiceEditActive && !isSpeaking) {
                            safeStartRecognition();
                        }
                    }, 1000);
                    if (cb) cb(); 
                };
                
                u.onerror = (e) => { 
                    log("Speech error:", e); 
                    isSpeaking = false;
                    setTimeout(() => {
                        if (voiceEditActive && !isSpeaking) {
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
        if (profileRec && isListening) {
            try {
                profileRec.stop();
                isListening = false;
                log("Stopped recognition for TTS");
            } catch (e) {
                log("Error stopping recognition for TTS:", e);
            }
        }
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

    function isValidInput(text) {
        if (!text || text.trim().length === 0) {
            return false;
        }

        const trimmedText = text.trim().toLowerCase();
        
        // Rate limiting
        const now = Date.now();
        if (now - lastInputTime < INPUT_COOLDOWN) {
            log("Input too soon, ignoring:", trimmedText);
            return false;
        }

        // Filter TTS phrases
        const ttsPhrases = [
            'what would you like to edit',
            'say the field name',
            'field updated',
            'say confirm to save',
            'say repeat to try again',
            'voice edit mode activated',
            'voice edit mode deactivated'
        ];

        if (ttsPhrases.some(phrase => trimmedText.includes(phrase))) {
            log("Filtered TTS phrase:", trimmedText);
            return false;
        }

        lastInputTime = now;
        return true;
    }

    function safeStartRecognition() {
        if (!voiceEditActive || isSpeaking) {
            return;
        }

        if (isListening) {
            return;
        }

        if (profileRec) {
            try {
                profileRec.stop();
            } catch (e) {}
            profileRec = null;
        }

        profileRec = createRecognizer();
        if (!profileRec) {
            speak("Speech recognition not available.");
            return;
        }

        profileRec.onresult = (ev) => {
            if (!voiceEditActive || isSpeaking) return;
            
            const text = ev.results[0][0].transcript.toLowerCase().trim();
            
            log(`Profile voice heard: "${text}"`);
            
            if (isValidInput(text)) {
                handleVoiceInput(text);
            }
        };

        profileRec.onend = () => {
            log("Profile recognition ended");
            isListening = false;
            
            if (voiceEditActive && !isSpeaking) {
                setTimeout(() => {
                    if (voiceEditActive && !isListening && !isSpeaking) {
                        safeStartRecognition();
                    }
                }, 1000);
            }
        };

        profileRec.onerror = (ev) => {
            log("Profile recognition error:", ev.error);
            isListening = false;
            
            if (voiceEditActive && !isSpeaking) {
                setTimeout(() => {
                    if (voiceEditActive && !isListening && !isSpeaking) {
                        safeStartRecognition();
                    }
                }, 2000);
            }
        };

        try {
            profileRec.start();
            isListening = true;
            log("Profile recognition started");
        } catch (e) {
            log("Profile start error:", e);
            isListening = false;
        }
    }

    function handleVoiceInput(text) {
        const trimmedText = text.trim().toLowerCase();

        // Cancel commands
        if (trimmedText.includes("cancel") || trimmedText.includes("stop") || trimmedText.includes("exit")) {
            speak("Voice edit mode deactivated.");
            stopVoiceEdit();
            return;
        }

        // Help command
        if (trimmedText.includes("help")) {
            speak("You can say: edit name, edit email, edit phone, edit location, edit about me, edit job title, edit education, edit skills, edit experience. Say cancel to stop.");
            return;
        }

        // If we're in field selection mode
        if (!currentField) {
            if (trimmedText.includes("edit ")) {
                const fieldName = trimmedText.replace("edit ", "").trim();
                const fieldId = fieldMap[fieldName];
                
                if (fieldId) {
                    const fieldElement = document.getElementById(fieldId);
                    if (fieldElement) {
                        currentField = fieldId;
                        speak(`Editing ${fieldName}. Please say the new value. Say "cancel" to go back.`, () => {
                            // Wait for user input
                        });
                    } else {
                        speak(`Field ${fieldName} not found. You can edit: name, email, phone, location, about me, job title, education, skills, or experience.`);
                    }
                } else {
                    speak(`I didn't understand which field to edit. You can say: edit name, edit email, edit phone, edit location, edit about me, edit job title, edit education, edit skills, or edit experience.`);
                }
            } else if (trimmedText.includes("save") || trimmedText.includes("done")) {
                speak("Saving all changes and exiting voice edit mode.");
                stopVoiceEdit();
                // Trigger form save if on edit page
                if (document.getElementById('profile-edit-form')) {
                    document.getElementById('profile-edit-form').dispatchEvent(new Event('submit'));
                }
            } else {
                speak("Please say which field you want to edit. For example: 'edit name' or 'edit email'. Say 'help' for available options.");
            }
        } else {
            // We're capturing a field value
            handleFieldValue(trimmedText);
        }
    }

    function handleFieldValue(value) {
        const fieldElement = document.getElementById(currentField);
        if (!fieldElement) {
            speak("Field not found. Please try again.");
            currentField = null;
            return;
        }

        // Special handling for different field types
        switch(currentField) {
            case 'edit-fullname':
                fieldElement.value = value.replace(/\b\w/g, l => l.toUpperCase());
                break;
            case 'edit-email':
                fieldElement.value = value.replace(/\s+/g, '').toLowerCase() + '@gmail.com';
                break;
            case 'edit-phone':
                fieldElement.value = value.replace(/\D/g, '');
                break;
            case 'edit-skills':
                // Add skill to the skills list
                const trimmedSkill = value.trim();
                if (trimmedSkill && !window.userSkills.includes(trimmedSkill)) {
                    window.userSkills.push(trimmedSkill);
                    if (typeof updateSkillsList === 'function') {
                        updateSkillsList();
                    }
                }
                break;
            default:
                fieldElement.value = value;
                break;
        }

        const fieldName = Object.keys(fieldMap).find(key => fieldMap[key] === currentField);
        speak(`Updated ${fieldName} to: ${value}. Say "confirm" to keep this, "repeat" to try again, or "next" to edit another field.`, () => {
            // Wait for confirmation
            setTimeout(() => {
                safeStartRecognition();
            }, 500);
        });

        // Set up confirmation handling
        const originalField = currentField;
        currentField = null;

        // Listen for confirmation
        setTimeout(() => {
            if (voiceEditActive) {
                speak("What would you like to do next?");
            }
        }, 2000);
    }

    function startVoiceEdit() {
        if (voiceEditActive) {
            speak("Voice edit is already active.");
            return;
        }

        log("Starting voice edit mode");
        voiceEditActive = true;
        currentField = null;
        lastInputTime = 0;

        // Stop main voice mode if running
        if (typeof window.stopVoiceMode === "function") {
            window.stopVoiceMode();
        }

        speak("Voice edit mode activated. You can edit your profile fields by voice. Say 'edit' followed by the field name. For example: 'edit name' or 'edit email'. Say 'help' for all options or 'cancel' to stop.", () => {
            setTimeout(() => {
                safeStartRecognition();
            }, 1500);
        });
    }

    function stopVoiceEdit() {
        log("Stopping voice edit mode");
        voiceEditActive = false;
        currentField = null;
        isListening = false;

        if (profileRec) {
            try {
                profileRec.stop();
            } catch (e) {}
            profileRec = null;
        }

        // Restart main voice mode
        setTimeout(() => {
            if (typeof window.startVoiceMode === "function") {
                window.startVoiceMode();
            }
        }, 2000);
    }

    // Initialize when DOM is loaded
    function initialize() {
        log("Voice profile module loaded");

        // Add voice edit button to profile pages
        addVoiceEditButton();
        
        // Setup spacebar for reading content
        setupSpacebarReading();
    }

    function addVoiceEditButton() {
        // Only add to edit profile page
        if (document.getElementById('profile-edit-form')) {
            const formActions = document.querySelector('.form-actions');
            if (formActions) {
                const voiceEditBtn = document.createElement('button');
                voiceEditBtn.type = 'button';
                voiceEditBtn.className = 'btn btn-outline';
                voiceEditBtn.innerHTML = '🎤 Voice Edit';
                voiceEditBtn.onclick = startVoiceEdit;
                
                formActions.insertBefore(voiceEditBtn, formActions.firstChild);
            }
        }
    }

    function setupSpacebarReading() {
        document.addEventListener("keydown", (e) => {
            // Only handle spacebar on profile pages
            if (e.code !== "Space") return;
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
            
            e.preventDefault();
            
            // Single spacebar - read current section
            if (!e.repeat) {
                readCurrentSection();
            }
        });
    }

    function readCurrentSection() {
        const activeElement = document.activeElement;
        let contentToRead = '';

        // Find the nearest section or use the main content
        let currentSection = activeElement.closest('.profile-section') || 
                            activeElement.closest('.profile-header') ||
                            document.getElementById('main-content');

        if (currentSection) {
            // Get text content without interactive elements
            const clone = currentSection.cloneNode(true);
            const interactiveElements = clone.querySelectorAll('button, input, textarea, select, a');
            interactiveElements.forEach(el => el.remove());
            
            contentToRead = clone.textContent.trim();
        } else {
            contentToRead = document.body.textContent.trim();
        }

        // Limit length for reasonable reading
        const demoText = contentToRead.length > 300 ? 
            contentToRead.substring(0, 300) + "..." : contentToRead;

        if (demoText) {
            speak(demoText);
        }
    }

    // Make functions globally available
    window.startVoiceEdit = startVoiceEdit;
    window.stopVoiceEdit = stopVoiceEdit;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        setTimeout(initialize, 100);
    }

    log("Voice profile editing module loaded");
})();
// voice-edit.js - Profile Page Only
(() => {
  const DEBUG = true;
  function log(...args) { if (DEBUG) console.log("🎤 VOICE EDIT:", ...args); }

  let editRec = null;
  let active = false;
  let isListening = false;
  let isSpeaking = false;
  let currentField = '';
  let fields = [];
  let currentFieldIndex = -1;
  let confirmationTimeout = null;
  let editMode = 'sequential';
  const AUTO_CONTINUE_DELAY = 8000;

  // Speech detection state
  let lastSpokenText = '';
  let speechStartTime = 0;
  let isSystemSpeaking = false;

  // Add helper function to get current user data
  function getCurrentUser() {
    try {
      const savedUser = localStorage.getItem('currentUser');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch (e) {
      log("Error getting current user:", e);
      return null;
    }
  }

  function isOnProfilePage() {
    const path = window.location.pathname;
    return path.includes('profile.html') || path.includes('edit-profile.html');
  }

  function speak(text, cb) {
    if (!isOnProfilePage()) {
      log("Not on profile page, blocking voice edit speech");
      if (cb) cb();
      return;
    }
    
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
            
            if (active && !isSpeaking && isOnProfilePage()) {
              safeStartRecognition();
            }
          }, 1000);
          if (cb) cb(); 
        };
        u.onerror = (e) => { 
          log("Speech error:", e); 
          isSpeaking = false;
          isSystemSpeaking = false;
          setTimeout(() => {
            if (active && !isSpeaking && isOnProfilePage()) {
              safeStartRecognition();
            }
          }, 1000);
          if (cb) cb(); 
        };
        window.speechSynthesis.speak(u);
      }, 300);
    }
  }

  function stopRecognitionTemporarily() {
    if (editRec && isListening) {
      try {
        editRec.stop();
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

  function clearConfirmationTimeout() {
    if (confirmationTimeout) {
      clearTimeout(confirmationTimeout);
      confirmationTimeout = null;
    }
  }

  function setupAutoContinue() {
    clearConfirmationTimeout();
    
    confirmationTimeout = setTimeout(() => {
      log("Auto-continuing after timeout");
      if (active && !isSpeaking && !isSystemSpeaking && isOnProfilePage()) {
        speak("Moving to next field.", () => {
          nextField();
        });
      }
    }, AUTO_CONTINUE_DELAY);
  }

  function showVoiceEditStatus() {
    if (!isOnProfilePage()) return;
    
    const statusElement = document.getElementById('voice-edit-status');
    if (statusElement) {
      statusElement.style.display = 'block';
    }
  }

  function hideVoiceEditStatus() {
    const statusElement = document.getElementById('voice-edit-status');
    if (statusElement) {
      statusElement.style.display = 'none';
    }
  }

  function updateVoiceEditStatus(fieldName, currentValue, newValue = '') {
    if (!isOnProfilePage()) return;
    
    const currentFieldElement = document.getElementById('current-field-name');
    const currentValueElement = document.getElementById('preview-current-value');
    const newValueElement = document.getElementById('preview-new-value');
    
    if (currentFieldElement) currentFieldElement.textContent = fieldName;
    if (currentValueElement) currentValueElement.textContent = currentValue;
    if (newValueElement) newValueElement.textContent = newValue || 'Not updated';
  }

  function getFieldValue(fieldId) {
    const element = document.getElementById(fieldId);
    if (!element) {
      log(`Field element not found: ${fieldId}`);
      return 'Not found';
    }
    
    try {
      if (element.tagName === 'SELECT' && element.multiple) {
        const selected = Array.from(element.selectedOptions).map(opt => opt.text);
        return selected.length > 0 ? selected.join(', ') : 'None selected';
      } else if (element.tagName === 'SELECT') {
        return element.options[element.selectedIndex]?.text || 'Not set';
      } else if (element.type === 'radio') {
        const selected = document.querySelector(`input[name="${element.name}"]:checked`);
        return selected ? selected.nextElementSibling?.textContent || selected.value : 'Not set';
      } else if (element.type === 'textarea') {
        return element.value || 'Empty';
      } else if (element.type === 'text' || element.type === 'email' || element.type === 'tel') {
        return element.value || 'Empty';
      } else {
        return element.value || 'Empty';
      }
    } catch (e) {
      log(`Error getting value for ${fieldId}:`, e);
      return 'Error reading value';
    }
  }

  function updateField(fieldId, value) {
    if (!isOnProfilePage()) return false;
    
    const element = document.getElementById(fieldId);
    if (!element) {
      log(`Field element not found for update: ${fieldId}`);
      return false;
    }

    try {
      if (element.tagName === 'SELECT' && element.multiple) {
        Array.from(element.options).forEach(option => {
          option.selected = false;
        });
        const spokenValues = value.toLowerCase().split(/[,&]|and/).map(v => v.trim());
        spokenValues.forEach(spokenValue => {
          for (let option of element.options) {
            if (option.text.toLowerCase().includes(spokenValue) || 
                option.value.toLowerCase().includes(spokenValue)) {
              option.selected = true;
              break;
            }
          }
        });
      } else if (element.tagName === 'SELECT') {
        for (let option of element.options) {
          if (option.text.toLowerCase().includes(value.toLowerCase()) || 
              option.value.toLowerCase().includes(value.toLowerCase())) {
            element.value = option.value;
            break;
          }
        }
      } else if (element.type === 'radio') {
        const radios = document.querySelectorAll(`input[name="${element.name}"]`);
        for (let radio of radios) {
          const labelText = radio.nextElementSibling?.textContent?.toLowerCase() || '';
          if (radio.value.toLowerCase().includes(value.toLowerCase()) || 
              labelText.includes(value.toLowerCase())) {
            radio.checked = true;
            break;
          }
        }
      } else {
        element.value = value;
      }
      
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    } catch (e) {
      log("Error updating field:", e);
      return false;
    }
  }

  function debugCurrentField() {
    if (currentFieldIndex >= 0 && currentFieldIndex < fields.length) {
      const field = fields[currentFieldIndex];
      const element = document.getElementById(field.id);
      log(`Current field: ${field.name} (ID: ${field.id})`);
      log(`Element found: ${!!element}`);
      if (element) {
        log(`Element value: "${element.value}"`);
        log(`Element type: ${element.type || element.tagName}`);
      }
      log(`Current value from function: "${field.currentValue()}"`);
    }
  }

  function populateAllEditForms() {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      log("No current user found");
      return;
    }
    
    log("Populating all edit forms with user data");
    
    // Populate basic info
    const fullnameField = document.getElementById('edit-fullname');
    const jobtitleField = document.getElementById('edit-jobtitle');
    const aboutField = document.getElementById('edit-about');
    
    if (fullnameField) {
      fullnameField.value = currentUser.fullname || '';
      log(`Populated fullname: "${currentUser.fullname}"`);
    }
    if (jobtitleField) {
      jobtitleField.value = currentUser.jobtitle || '';
      log(`Populated jobtitle: "${currentUser.jobtitle}"`);
    }
    if (aboutField) {
      aboutField.value = currentUser.about || '';
      log(`Populated about: "${currentUser.about}"`);
    }
    
    // Populate contact info
    const emailField = document.getElementById('edit-email');
    const phoneField = document.getElementById('edit-phone');
    const locationField = document.getElementById('edit-location');
    
    if (emailField) {
      emailField.value = currentUser.email || '';
      log(`Populated email: "${currentUser.email}"`);
    }
    if (phoneField) {
      phoneField.value = currentUser.phone || '';
      log(`Populated phone: "${currentUser.phone}"`);
    }
    if (locationField) {
      locationField.value = currentUser.location || '';
      log(`Populated location: "${currentUser.location}"`);
    }
    
    // Populate professional info
    const educationField = document.getElementById('edit-education');
    const experienceField = document.getElementById('edit-experience');
    
    if (educationField) {
      educationField.value = currentUser.education || '';
      log(`Populated education: "${currentUser.education}"`);
    }
    if (experienceField) {
      experienceField.value = currentUser.experience || '';
      log(`Populated experience: "${currentUser.experience}"`);
    }
    
    // Populate job seeking status
    if (currentUser.jobSeeking) {
      const jobSeekingRadio = document.querySelector(`input[name="job-seeking"][value="${currentUser.jobSeeking}"]`);
      if (jobSeekingRadio) {
        jobSeekingRadio.checked = true;
        log(`Populated job seeking: "${currentUser.jobSeeking}"`);
      }
    }
    
    // Populate disabilities
    const disabilitiesSelect = document.getElementById('edit-disabilities');
    if (disabilitiesSelect && currentUser.disabilities) {
      Array.from(disabilitiesSelect.options).forEach(option => {
        option.selected = currentUser.disabilities.includes(option.value);
      });
      log(`Populated disabilities: "${currentUser.disabilities}"`);
    }
    
    // Populate skills
    if (typeof window.userSkills !== 'undefined' && typeof window.updateSkillsList === 'function') {
      window.userSkills = currentUser.skills || [];
      window.updateSkillsList();
      log(`Populated skills: "${currentUser.skills}"`);
    }
  }

  function initializeFields() {
    if (!isOnProfilePage()) return;
    
    fields = [
      {
        id: 'edit-fullname',
        name: 'full name',
        currentValue: () => getFieldValue('edit-fullname'),
        speakPrompt: (current) => `Current full name is: ${current}. Say your new full name, "skip" to keep it, or "next" to move to the next field.`
      },
      {
        id: 'edit-jobtitle', 
        name: 'job title',
        currentValue: () => getFieldValue('edit-jobtitle'),
        speakPrompt: (current) => `Current job title is: ${current}. Say your new job title, "skip" to keep it, or "next" to continue.`
      },
      {
        id: 'edit-about',
        name: 'about me',
        currentValue: () => {
          const value = getFieldValue('edit-about');
          return value.length > 50 ? value.substring(0, 50) + '...' : value;
        },
        speakPrompt: (current) => `Current about section: ${current}. Say your new about text, "skip" to keep it, or "next" to continue.`
      },
      {
        id: 'edit-email',
        name: 'email address',
        currentValue: () => getFieldValue('edit-email'),
        speakPrompt: (current) => `Current email is: ${current}. Say your new email, "skip" to keep it, or "next" to continue.`
      },
      {
        id: 'edit-phone',
        name: 'phone number',
        currentValue: () => getFieldValue('edit-phone'),
        speakPrompt: (current) => `Current phone number is: ${current}. Say your new phone number, "skip" to keep it, or "next" to continue.`
      },
      {
        id: 'edit-location',
        name: 'location',
        currentValue: () => getFieldValue('edit-location'),
        speakPrompt: (current) => `Current location is: ${current}. Say your new location, "skip" to keep it, or "next" to continue.`
      },
      {
        id: 'edit-education',
        name: 'education level',
        currentValue: () => getFieldValue('edit-education'),
        speakPrompt: (current) => `Current education level is: ${current}. Say your new education level like "high school" or "bachelor's degree", "skip" to keep it, or "next" to continue.`
      },
      {
        id: 'edit-disabilities',
        name: 'disabilities',
        currentValue: () => getFieldValue('edit-disabilities'),
        speakPrompt: (current) => `Current disabilities: ${current}. Say your disabilities like "visual impairment" or "mobility impairment", "skip" to keep current, or "next" to continue.`
      },
      {
        id: 'edit-skills',
        name: 'skills',
        currentValue: () => {
          // Try multiple ways to get skills
          const skillsInput = document.getElementById('edit-skills');
          if (skillsInput && skillsInput.value) {
            return skillsInput.value;
          }
          
          const skillsList = document.getElementById('edit-skills-list');
          if (skillsList) {
            const skills = Array.from(skillsList.querySelectorAll('.skill-tag')).map(tag => 
              tag.textContent.replace('×', '').trim()
            );
            return skills.length > 0 ? skills.join(', ') : 'No skills';
          }
          
          return 'No skills';
        },
        speakPrompt: (current) => `Current skills: ${current}. Say a skill to add it, say "remove skills" to clear all, "skip" to keep current, or "next" to continue.`
      },
      {
        id: 'edit-experience',
        name: 'work experience',
        currentValue: () => {
          const value = getFieldValue('edit-experience');
          return value.length > 50 ? value.substring(0, 50) + '...' : value;
        },
        speakPrompt: (current) => `Current work experience: ${current}. Say your new work experience, "skip" to keep it, or "next" to continue.`
      }
    ];
    
    // Debug: Log what fields we found
    log("Initialized fields:", fields.map(f => ({ id: f.id, name: f.name, current: f.currentValue() })));
  }

  function safeStartRecognition() {
    if (!active || isSpeaking || isSystemSpeaking || !isOnProfilePage()) return;
    if (isListening) return;

    if (editRec) {
      try { editRec.stop(); } catch (e) {}
      editRec = null;
    }

    editRec = createRecognizer();
    if (!editRec) {
      speak("Speech recognition not available.");
      return;
    }

    editRec.onresult = (ev) => {
      if (!active || isSpeaking || isSystemSpeaking || !isOnProfilePage()) return;
      
      const text = ev.results[0][0].transcript.trim();
      
      log(`Heard: "${text}" Field: ${currentField}`);
      
      clearConfirmationTimeout();
      handleTranscript(text);
    };

    editRec.onend = () => {
      log("Recognition ended");
      isListening = false;
      
      if (active && !isSpeaking && !isSystemSpeaking && isOnProfilePage()) {
        setTimeout(() => {
          if (active && !isListening && !isSpeaking && !isSystemSpeaking && isOnProfilePage()) {
            safeStartRecognition();
          }
        }, 1000);
      }
    };

    editRec.onerror = (ev) => {
      log("Recognition error:", ev.error);
      isListening = false;
      
      if (active && !isSpeaking && !isSystemSpeaking && isOnProfilePage()) {
        setTimeout(() => {
          if (active && !isListening && !isSpeaking && !isSystemSpeaking && isOnProfilePage()) {
            safeStartRecognition();
          }
        }, 2000);
      }
    };

    try {
      editRec.start();
      isListening = true;
      log("Recognition started");
    } catch (e) {
      log("Start error:", e);
      isListening = false;
    }
  }

  function nextField() {
    if (!isOnProfilePage()) return;
    
    currentFieldIndex++;
    
    if (currentFieldIndex < fields.length) {
      const field = fields[currentFieldIndex];
      currentField = field.name;
      
      // Debug the current field
      debugCurrentField();
      
      const currentValue = field.currentValue();
      updateVoiceEditStatus(field.name, currentValue);
      
      speak(field.speakPrompt(currentValue), () => {
        setupAutoContinue();
        safeStartRecognition();
      });
    } else {
      speak("All fields have been reviewed. Say 'save' to save your changes, 'restart' to go through all fields again, or 'cancel' to exit without saving.");
    }
  }

  function processEmailInput(spokenText) {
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

  function processEducationInput(spokenText) {
    const text = spokenText.toLowerCase();
    if (text.includes('high school')) return 'High School';
    if (text.includes('diploma')) return 'Diploma';
    if (text.includes('bachelor') || text.includes('undergraduate')) return "Bachelor's Degree";
    if (text.includes('master') || text.includes('postgraduate')) return "Master's Degree";
    if (text.includes('phd') || text.includes('doctorate')) return 'PhD';
    return spokenText;
  }

  function processDisabilitiesInput(spokenText) {
    const text = spokenText.toLowerCase();
    const disabilities = [];
    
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
    
    return disabilities.join(', ');
  }

  function addSkill(skill) {
    const trimmedSkill = skill.trim();
    if (trimmedSkill && typeof window.addSkill === 'function') {
      window.addSkill(trimmedSkill);
      return true;
    }
    return false;
  }

  function removeAllSkills() {
    if (typeof window.userSkills !== 'undefined') {
      window.userSkills = [];
      if (typeof window.updateSkillsList === 'function') {
        window.updateSkillsList();
      }
      return true;
    }
    return false;
  }

  function handleTranscript(transcript) {
    if (isSpeaking || isSystemSpeaking || !isOnProfilePage()) return;

    const trimmedText = transcript.toLowerCase().trim();
    log("Processing transcript:", trimmedText);

    if (trimmedText.includes("cancel") || trimmedText.includes("stop") || trimmedText.includes("exit")) {
      speak("Voice edit cancelled. No changes have been saved.");
      stopVoiceEdit();
      return;
    }

    if (trimmedText.includes("done") || trimmedText.includes("finish") || trimmedText.includes("save")) {
      speak("Saving your changes and exiting voice edit.");
      stopVoiceEdit();
      setTimeout(() => {
        const saveBtn = document.querySelector('#profile-edit-form button[type="submit"]');
        if (saveBtn) {
          saveBtn.click();
        }
      }, 1000);
      return;
    }

    if (trimmedText.includes("help")) {
      speak("I'm guiding you through each field in your profile. For each field, I'll tell you the current value and ask if you want to change it. You can say: your new value, 'skip' to keep the current value, 'next' to move forward, 'previous' to go back, 'save' when you're done, or 'cancel' to stop without saving.");
      return;
    }

    if (trimmedText.includes("skip") || trimmedText.includes("keep") || trimmedText.includes("no change")) {
      speak("Keeping current " + currentField + ". Moving to next field.");
      nextField();
      return;
    }

    if (trimmedText.includes("next")) {
      speak("Moving to next field.");
      nextField();
      return;
    }

    if (trimmedText.includes("previous") || trimmedText.includes("back")) {
      if (currentFieldIndex > 0) {
        currentFieldIndex -= 2;
        speak("Going back to previous field.");
        nextField();
      } else {
        speak("This is the first field.");
      }
      return;
    }

    if (trimmedText.includes("restart") || trimmedText.includes("start over")) {
      currentFieldIndex = -1;
      speak("Restarting from the beginning.");
      nextField();
      return;
    }

    if (trimmedText.includes("choose field") || trimmedText.includes("select field")) {
      speak("Selective field editing. Say the name of the field you want to edit: full name, job title, about me, email, phone, location, education, disabilities, skills, or work experience.");
      editMode = 'selective';
      return;
    }

    if (trimmedText.includes("sequential") || trimmedText.includes("all fields")) {
      speak("Sequential field editing. I'll guide you through all fields one by one.");
      editMode = 'sequential';
      currentFieldIndex = -1;
      nextField();
      return;
    }

    if (editMode === 'selective') {
      let fieldToEdit = null;
      
      if (trimmedText.includes('full name')) fieldToEdit = fields[0];
      else if (trimmedText.includes('job title')) fieldToEdit = fields[1];
      else if (trimmedText.includes('about me') || trimmedText.includes('about')) fieldToEdit = fields[2];
      else if (trimmedText.includes('email')) fieldToEdit = fields[3];
      else if (trimmedText.includes('phone')) fieldToEdit = fields[4];
      else if (trimmedText.includes('location')) fieldToEdit = fields[5];
      else if (trimmedText.includes('education')) fieldToEdit = fields[6];
      else if (trimmedText.includes('disabilities')) fieldToEdit = fields[7];
      else if (trimmedText.includes('skills')) fieldToEdit = fields[8];
      else if (trimmedText.includes('work experience') || trimmedText.includes('experience')) fieldToEdit = fields[9];
      
      if (fieldToEdit) {
        currentFieldIndex = fields.indexOf(fieldToEdit);
        currentField = fieldToEdit.name;
        const currentValue = fieldToEdit.currentValue();
        updateVoiceEditStatus(fieldToEdit.name, currentValue);
        
        speak(`Editing ${fieldToEdit.name}. Current value: ${currentValue}. Say your new value or "skip" to keep current.`, () => {
          setupAutoContinue();
          safeStartRecognition();
        });
        return;
      }
    }

    if (currentFieldIndex >= 0 && currentFieldIndex < fields.length) {
      const field = fields[currentFieldIndex];
      
      if (field.id === 'edit-skills') {
        if (trimmedText.includes("remove skills") || trimmedText.includes("clear skills")) {
          if (removeAllSkills()) {
            speak("All skills have been removed. Say another skill to add it, or say 'next' to continue.");
          } else {
            speak("I couldn't remove the skills. Please try again.");
          }
          return;
        } else if (trimmedText.includes("skip") || trimmedText.includes("next")) {
          nextField();
          return;
        } else {
          if (addSkill(transcript)) {
            const newSkills = field.currentValue();
            updateVoiceEditStatus(field.name, field.currentValue(), `Added: ${transcript}`);
            speak(`Skill added. Current skills: ${newSkills}. Say another skill, "remove skills" to clear all, or "next" to continue.`);
          } else {
            speak("I couldn't add that skill. Please try again or say 'next' to continue.");
          }
          return;
        }
      }
      
      if (trimmedText.includes("skip") || trimmedText.includes("next")) {
        nextField();
        return;
      }
      
      let processedValue = transcript;
      
      if (field.id === 'edit-email') {
        processedValue = processEmailInput(trimmedText);
      } else if (field.id === 'edit-phone') {
        processedValue = trimmedText.replace(/\D/g, "");
      } else if (field.id === 'edit-education') {
        processedValue = processEducationInput(trimmedText);
      } else if (field.id === 'edit-disabilities') {
        processedValue = processDisabilitiesInput(trimmedText);
      }
      
      const success = updateField(field.id, processedValue);
      
      if (success) {
        const newValue = getFieldValue(field.id);
        updateVoiceEditStatus(field.name, field.currentValue(), newValue);
        speak(`Thank you. ${field.name} has been updated to: ${newValue}. Moving to next field.`, () => {
          setTimeout(() => {
            nextField();
          }, 1500);
        });
      } else {
        speak(`I couldn't update the ${field.name}. Please try again or say "skip" to move to the next field.`);
      }
    }
  }

  function startVoiceEdit() {
    if (!isOnProfilePage()) {
      log("Cannot start voice edit - not on profile page");
      speak("Voice edit is only available on profile pages.");
      return;
    }
    
    if (active) {
      speak("Voice edit is already active.");
      return;
    }
    
    log("Starting voice edit on profile page");
    active = true;
    window.voiceEditActive = true;
    
    if (typeof window.stopVoiceMode === "function") {
      window.stopVoiceMode();
    }
    
    // MAKE ALL EDIT FORMS VISIBLE FOR VOICE EDIT
    document.querySelectorAll('.edit-form').forEach(form => {
      form.style.display = 'block';
    });
    
    // HIDE ALL SECTION CONTENTS
    document.querySelectorAll('.section-content').forEach(content => {
      content.style.display = 'none';
    });
    
    // SHOW EDIT BUTTONS
    document.querySelectorAll('.section-edit-btn').forEach(btn => {
      btn.style.display = 'inline-block';
    });
    
    // POPULATE FORM FIELDS WITH CURRENT DATA
    populateAllEditForms();
    
    initializeFields();
    currentFieldIndex = -1;
    editMode = 'sequential';
    
    showVoiceEditStatus();
    
    speak("Welcome to voice edit mode. You have two options: Say 'sequential' to go through all fields one by one, or say 'choose field' to select which field to edit. Say 'help' for more options.", () => {
      setupAutoContinue();
      safeStartRecognition();
    });
  }

  function stopVoiceEdit() {
    log("Stopping voice edit");
    active = false;
    window.voiceEditActive = false;
    isListening = false;
    isSystemSpeaking = false;
    clearConfirmationTimeout();
    
    if (editRec) {
      try { editRec.stop(); } catch (e) {}
      editRec = null;
    }
    
    // RESTORE ORIGINAL DISPLAY STATE
    document.querySelectorAll('.edit-form').forEach(form => {
      form.style.display = 'none';
    });
    
    document.querySelectorAll('.section-content').forEach(content => {
      content.style.display = 'block';
    });
    
    document.querySelectorAll('.section-edit-btn').forEach(btn => {
      btn.style.display = 'none';
    });
    
    hideVoiceEditStatus();
    
    setTimeout(() => {
      if (typeof window.startVoiceMode === "function") {
        window.startVoiceMode();
      }
    }, 2000);
  }

  function checkAutoStart() {
    if (!isOnProfilePage()) return;
    
    const urlParams = new URLSearchParams(window.location.search);
    const voiceParam = urlParams.get('voice');
    
    const autoStart = localStorage.getItem('autoVoiceEdit');
    
    if (voiceParam === 'true' || autoStart === 'true') {
      log('Auto-starting voice edit on profile page');
      localStorage.removeItem('autoVoiceEdit');
      
      setTimeout(() => {
        if (document.readyState === 'complete') {
          startVoiceEdit();
        } else {
          window.addEventListener('load', () => {
            setTimeout(startVoiceEdit, 1000);
          });
        }
      }, 3000);
    }
  }

  function initializeVoiceEditButton() {
    if (!isOnProfilePage()) return;
    
    const existingButtons = document.querySelectorAll('#voice-edit-btn');
    existingButtons.forEach(btn => btn.remove());
    
    const formActions = document.querySelector('.form-actions');
    if (formActions && !document.getElementById('voice-edit-btn')) {
      const voiceEditBtn = document.createElement('button');
      voiceEditBtn.id = 'voice-edit-btn';
      voiceEditBtn.type = 'button';
      voiceEditBtn.className = 'btn btn-outline';
      voiceEditBtn.innerHTML = '🎤 Voice Edit';
      voiceEditBtn.style.marginRight = '10px';
      voiceEditBtn.addEventListener('click', startVoiceEdit);
      formActions.insertBefore(voiceEditBtn, formActions.firstChild);
    }
  }

  function initialize() {
    log("Initializing voice edit");
    
    initializeVoiceEditButton();
    
    const cancelVoiceEditBtn = document.getElementById('cancel-voice-edit');
    if (cancelVoiceEditBtn) {
      cancelVoiceEditBtn.addEventListener('click', stopVoiceEdit);
    }
    
    checkAutoStart();
  }

  window.triggerVoiceEdit = function() {
    localStorage.setItem('autoVoiceEdit', 'true');
    if (isOnProfilePage()) {
      startVoiceEdit();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    setTimeout(initialize, 100);
  }

  window.startVoiceEdit = startVoiceEdit;
  window.stopVoiceEdit = stopVoiceEdit;
  window.voiceEditActive = false;

  log("Voice edit module loaded - Profile page only");
})();
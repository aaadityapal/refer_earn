document.addEventListener("DOMContentLoaded", () => {
  // =========================================
  // REFERRAL LINK GENERATION
  // =========================================

  // Check if user has a stored referrer ID
  const storedReferrerId = localStorage.getItem('referrerId');
  const storedPhone = localStorage.getItem('referrerPhone');

  if (storedReferrerId) {
    updateReferralLink(storedReferrerId);
    // Pre-fill phone number if available
    if (storedPhone) {
      const phoneInput = document.getElementById("referrerIdHero");
      if (phoneInput) {
        phoneInput.value = storedPhone;
      }
    }
  }

  // Listen for phone number input to generate referral link
  const referrerPhoneInput = document.getElementById("referrerIdHero");
  if (referrerPhoneInput) {
    referrerPhoneInput.addEventListener('blur', async function () {
      const phone = this.value.trim();
      if (phone.length === 10) {
        await fetchReferrerId(phone);
      }
    });
  }

  // Setup social sharing
  function shareSocial(type) {
    // Get current referral link value
    const referralLinkElement = document.getElementById("referralLink");
    const referralLink = referralLinkElement ? referralLinkElement.value : "";
    const shareText = "Check out Architects Hive! Use my referral link to get started:";

    let url = "";

    // Ensure buttons have proper hrefs if possible, or open new window
    switch (type) {
      case "whatsapp":
        url = `https://wa.me/?text=${encodeURIComponent(shareText + " " + referralLink)}`;
        break;
      case "instagram":
        // Instagram doesn't support direct link sharing via URL, opening creates a new post flow on mobile or home on web
        url = "https://www.instagram.com/";
        break;
      case "facebook":
        // Facebook sharing usually just takes the URL
        url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referralLink)}`;
        break;
      case "email":
        // Handled in HTML via mailto:
        break;
    }

    if (url) {
      window.open(url, "_blank");
    }
  }

  // Expose function globally for onclick attributes
  window.shareSocial = shareSocial;

  // =========================================
  // ANIMATION OBSERVER
  // =========================================
  const revealElements = document.querySelectorAll(".reveal");

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("active");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 },
  );

  revealElements.forEach((el) => revealObserver.observe(el));


  // =========================================
  // HIGH PERFORMANCE MARQUEE (CSS BASED)
  // =========================================
  function setupCssMarquee(selector, speedSecs = 40) {
    const container = document.querySelector(selector);

    if (container) {
      // Check if track already exists (from HTML structure)
      let track = container.querySelector('.marquee-track');

      if (!track) {
        // Fallback for dynamic content if needed, though we expect HTML to be ready
        if (container.children.length === 0) return;

        track = document.createElement('div');
        track.className = 'marquee-track';
        const originals = Array.from(container.children);
        originals.forEach(child => track.appendChild(child));
        container.appendChild(track);
        container.classList.add('marquee-container-optimized');
      }

      // Get the original items (now inside the track)
      // Note: If we run this multiple times, we need to be careful not to clone clones.
      // Assuming this runs once on init.
      const originals = Array.from(track.children);

      originals.forEach(child => {
        // Ensure visibility if they were hidden by reveal logic
        if (child.classList.contains('reveal')) {
          child.classList.add('active');
          child.style.transition = 'none';
          child.style.setProperty('opacity', '1', 'important');
          child.style.transform = 'translateY(0)';
        }
      });

      // Clone children to fill the loop
      originals.forEach(child => {
        const clone = child.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });

      // Set custom speed variable
      track.style.setProperty('--scroll-duration', `${speedSecs}s`);
    }
  }

  // Initialize optimized scrolling
  // Initialize optimized scrolling
  setupCssMarquee(".interior-scroll-container", 40); // 40s duration
  // (Marquee setup removed for Split Layout - replaced by vertical flow)

});

function copyLink() {
  const copyText = document.getElementById("referralLink");

  // Select the text field
  copyText.select();
  copyText.setSelectionRange(0, 99999);

  // Copy with fallback
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard
      .writeText(copyText.value)
      .then(() => showToast("Link copied successfully!"))
      .catch((err) => {
        console.error(err);
        fallbackCopy(copyText);
      });
  } else {
    fallbackCopy(copyText);
  }
}

function fallbackCopy(input) {
  try {
    document.execCommand("copy");
    showToast("Link copied!");
  } catch (err) {
    showToast("Failed to copy");
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.innerHTML = `<i class="fa-solid fa-check-circle"></i> ${message}`;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

// =========================================
// REFERRAL LINK HELPER FUNCTIONS
// =========================================

/**
 * Fetch referrer ID from API based on phone number
 */
async function fetchReferrerId(phone) {
  try {
    const response = await fetch(`api/get_stats.php?phone=${phone}`);

    // Check if response is ok
    if (!response.ok) {
      // If 404, user doesn't exist yet — will be created on first referral
      if (response.status === 404) {
        return;
      }
      throw new Error(`API error: ${response.status}`);
    }

    // Get response text first
    const responseText = await response.text();

    // Try to parse JSON
    let result;
    try {
      result = JSON.parse(responseText);
    } catch (jsonError) {
      return; // Silently fail - not critical
    }

    if (result.success && result.data && result.data.statistics) {
      const referrerId = result.data.statistics.referrer_id;
      if (referrerId) {
        // Store in localStorage
        localStorage.setItem('referrerId', referrerId);
        localStorage.setItem('referrerPhone', phone);

        // Update the referral link
        updateReferralLink(referrerId);

        // Show success message
        showToast('Your unique referral link is ready!');
      }
    }
  } catch (error) {
    // Silently fail - not critical for UX
  }
}

/**
 * Update the referral link display
 */
function updateReferralLink(referrerId) {
  const referralLinkInput = document.getElementById('referralLink');
  if (referralLinkInput) {
    referralLinkInput.value = `https://architectshive.com/ref/${referrerId}`;
  }
}


// =========================================
// REGISTRY FORM HANDLING
// =========================================
async function handleRegistrySubmit(e) {
  e.preventDefault();

  const btn = document.getElementById("registrySubmitBtn");
  const btnText = btn.querySelector(".btn-text");
  const btnLoader = btn.querySelector(".btn-loader");
  const successOverlay = document.getElementById("registrySuccess");

  // Get form data
  const formData = {
    referrerName: document.getElementById("referrerNameHero").value.trim(),
    referrerPhone: document.getElementById("referrerIdHero").value.trim(),
    refereeName: document.getElementById("refereeNameHero").value.trim(),
    refereePhone: document.getElementById("refereeNumberHero").value.trim(),
    projectType: document.getElementById("projectTypeHero").value,
    consent: true
  };

  // Validate project type selection
  if (formData.projectType === "Select Project Type") {
    showToast("Please select a project type");
    return;
  }

  // 1. Loading State
  btn.disabled = true;
  btnText.style.display = "none";
  btnLoader.style.display = "inline-block";

  // Simulate success for local testing (file:// protocol)
  if (window.location.protocol === 'file:') {
    setTimeout(() => {
      btn.disabled = false;
      btnText.style.display = "block";
      btnLoader.style.display = "none";

      if (successOverlay) {
        successOverlay.style.display = 'flex';
        setTimeout(() => successOverlay.classList.add('active'), 10);
      }

      if (e.target && typeof e.target.reset === 'function') {
        e.target.reset();
      }

      showToast("Referral submitted successfully (Demo Mode)");
    }, 1200);
    return;
  }

  try {
    // Make API call
    const response = await fetch('api/submit_referral.php', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData)
    });

    // Check if response is ok
    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const responseText = await response.text();

    // Try to parse JSON
    let result;
    try {
      result = JSON.parse(responseText);
    } catch (jsonError) {
      throw new Error('Invalid response from server. Please try again.');
    }

    if (result.success) {
      // 2. Success State
      btn.disabled = false;
      btnText.style.display = "block";
      btnLoader.style.display = "none";

      // Store referrer ID and update referral link
      if (result.data.referrer_id) {
        localStorage.setItem('referrerId', result.data.referrer_id);
        localStorage.setItem('referrerPhone', formData.referrerPhone);
        updateReferralLink(result.data.referrer_id);
      }

      // Update success message with referrer ID and referral code
      const successMessage = document.querySelector('.success-overlay h3');
      const successDescription = document.querySelector('.success-overlay p');

      if (successMessage && result.data.referrer_id) {
        successMessage.innerHTML = `Referral Registered!`;

        if (successDescription) {
          successDescription.innerHTML = `
            <strong style="color: #ea1d24;">Your Referrer ID:</strong> ${result.data.referrer_id}<br>
            <strong style="color: #ea1d24;">Referral Code:</strong> ${result.data.referral_code || 'N/A'}<br>
            <small style="font-size: 0.8em; color: #666; margin-top: 0.5rem; display: block;">
              Use your Referrer ID to share your link. Each referral gets a unique code.
            </small>
          `;
        }
      }

      // Show Overlay with Animation
      successOverlay.style.display = "flex";
      setTimeout(() => {
        successOverlay.classList.add("active");
      }, 10);

      // Reset Form
      e.target.reset();

      // Auto-scroll to next section after a brief success message view
      setTimeout(() => {
        const nextSection = document.querySelector('.architecture-section');
        if (nextSection) {
          nextSection.scrollIntoView({ behavior: 'smooth' });
          resetRegistry();
        }
      }, 2000);
    } else {
      throw new Error(result.message || 'Failed to submit referral');
    }
  } catch (error) {
    // Error handling
    btn.disabled = false;
    btnText.style.display = "block";
    btnLoader.style.display = "none";

    showToast(error.message || "Failed to submit referral. Please try again.");
  }
}

function resetRegistry() {
  const successOverlay = document.getElementById("registrySuccess");
  successOverlay.classList.remove("active");

  // Wait for transition to finish before hiding
  setTimeout(() => {
    successOverlay.style.display = "none";
  }, 300);
}

// =========================================
// WAVY ROADMAP SVG PATH DRAWING
// =========================================
function drawRoad() {
  const container = document.querySelector('.roadmap-wavy-container');
  const svgPath = document.getElementById('roadPath');
  const milestones = [
    document.getElementById('m1'),
    document.getElementById('m2'),
    document.getElementById('m3'),
    document.getElementById('m4'),
    document.getElementById('m5'),
    document.getElementById('m6'),
    document.getElementById('m7'),
    document.getElementById('m8'),
    document.getElementById('m9'),
    document.getElementById('m10')
  ];

  // Only draw on desktop
  if (!container || !svgPath || window.innerWidth < 900) return;

  const containerRect = container.getBoundingClientRect();
  let pathD = "";

  /* Wavy Effect + Snake Logic */

  milestones.forEach((m, index) => {
    if (!m) return;

    // Adjust logic to point to the center of the milestone-point specifically
    const point = m.querySelector('.milestone-point');
    if (!point) return;

    const rect = point.getBoundingClientRect();

    const x = rect.left - containerRect.left + rect.width / 2;
    const y = rect.top - containerRect.top + rect.height / 2;

    if (index === 0) {
      pathD += `M ${x} ${y}`;
    } else {
      const prevM = milestones[index - 1];
      if (!prevM) return;

      const prevPoint = prevM.querySelector('.milestone-point');
      if (!prevPoint) return;

      const prevRect = prevPoint.getBoundingClientRect();
      const prevX = prevRect.left - containerRect.left + prevRect.width / 2;
      const prevY = prevRect.top - containerRect.top + prevRect.height / 2;

      // Wave Amplitude
      const waveAmp = 50;
      const direction = (index % 2 !== 0) ? -1 : 1;
      const isVertical = Math.abs(y - prevY) > 50;

      if (isVertical) {
        // Curve outwards for the turn
        const controlOffset = 80;
        pathD += ` C ${prevX + controlOffset} ${prevY}, ${x + controlOffset} ${y}, ${x} ${y}`;
      } else {
        // Horizontal Wavy Arc
        // If Row 2 (index > 4), we are moving Right to Left. 
        // The flow logic still holds (prevX > x), so midX calculates correctly.
        const midX = (prevX + x) / 2;

        /* 
           For Row 2, if we want the waves to look consistent (humps up/down),
           we need to consider the direction of travel.
           But simpler just to flip Y control point.
        */

        const ctrlY = prevY + (waveAmp * direction);
        pathD += ` C ${midX} ${ctrlY}, ${midX} ${ctrlY}, ${x} ${y}`;
      }
    }
  });

  svgPath.setAttribute('d', pathD);
}

// Initialize roadmap on load and resize
window.addEventListener('load', drawRoad);
window.addEventListener('resize', drawRoad);
setTimeout(drawRoad, 500); 

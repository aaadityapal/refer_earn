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

  // =========================================
  // LOAD NEWSLETTER COMPONENT
  // =========================================
  const newsletterContainer = document.getElementById('newsletter-container');
  if (newsletterContainer) {
    fetch('newsletter.html')
      .then(response => response.text())
      .then(html => {
        newsletterContainer.innerHTML = html;
        // Re-run observer on newly injected elements wrapper
        const newReveals = newsletterContainer.querySelectorAll('.reveal');
        if (typeof revealObserver !== 'undefined' && newReveals.length > 0) {
            newReveals.forEach(el => revealObserver.observe(el));
        }
        
        // Make sure only valid months for the current year are showing
        if (typeof filterMonthsForYear === 'function') {
            const currentYear = new Date().getFullYear();
            filterMonthsForYear(currentYear);
        }
        
        // Start image rotation logic if multiple images exist
        if (typeof startImageRotation === 'function') {
            startImageRotation();
        }
        
        // Initialize the newsletter modal
        if (typeof initializeNewsletterModal === 'function') {
            initializeNewsletterModal();
        }
      })
      .catch(err => console.error('Failed to load newsletter:', err));
  }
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

// =========================================
// NEWSLETTER LOGIC 
// =========================================
function toggleYearDropdown() {
  const dropdown = document.getElementById('yearDropdown');
  if (dropdown) {
      dropdown.classList.toggle('show');
  }
}

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
  const dropdown = document.getElementById('yearDropdown');
  if (dropdown && dropdown.classList.contains('show')) {
      const isClickInside = e.target.closest('.year-dropdown-container');
      if (!isClickInside) {
          dropdown.classList.remove('show');
      }
  }
});

function filterMonthsForYear(selectedYear) {
  const cards = document.querySelectorAll('#months-container .newsletter-card');
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth(); // 0 = Jan, 11 = Dec

  cards.forEach(card => {
      const cardMonth = parseInt(card.getAttribute('data-month'), 10);
      
      if (selectedYear > currentYear) {
          // Future year: Hide everything
          card.style.display = 'none';
      } else if (selectedYear === currentYear) {
          // Current year: Hide future months
          if (cardMonth > currentMonth) {
              card.style.display = 'none';
          } else {
              card.style.display = 'flex';
          }
      } else {
          // Past year: Show all months
          card.style.display = 'flex';
      }
  });
}

function loadCalendarYear(year) {
  const title = document.getElementById('calendarYearTitle');
  const container = document.getElementById('months-container');
  const dropdown = document.getElementById('yearDropdown');
  
  // Hide dropdown
  if (dropdown) dropdown.classList.remove('show');
  
  if (title && container) {
      // Visual fading effect to simulate loading new archive data
      container.style.opacity = '0.3';
      title.innerHTML = `${year} Archives <i class="fa-solid fa-spinner fa-spin" style="font-size: 1rem; margin-left:10px; color:#ea1d24;"></i>`;
      
      // Simulate API call delay for effect
      setTimeout(() => {
          title.innerHTML = `${year} Archives`;
          
          // Apply time-based filtering before fading back in
          filterMonthsForYear(year);
          container.style.opacity = '1';
          
          // Re-shuffle images slightly to simulate completely new data
          const images = container.querySelectorAll('.img-wrapper img');
          images.forEach(img => {
              let src = img.getAttribute('src');
              if (src.includes('&sig=')) {
                  src = src.replace(/&sig=\d+/, `&sig=${Math.floor(Math.random() * 1000)}`);
              } else {
                  src = src + `&sig=${Math.floor(Math.random() * 1000)}`;
              }
              img.src = src;
          });
          
          showToast(`Loaded ${year} Archives`);
      }, 800);
  }
}

// Make functions globally available for inline onclick handlers
window.toggleYearDropdown = toggleYearDropdown;
window.loadCalendarYear = loadCalendarYear;
window.filterMonthsForYear = filterMonthsForYear;

// Image Rotation Logic
let imageRotationInterval;

function startImageRotation() {
  // Clear any existing interval to prevent duplicates
  if (imageRotationInterval) clearInterval(imageRotationInterval);
  
  imageRotationInterval = setInterval(() => {
    // Only target visible cards
    const visibleCards = Array.from(document.querySelectorAll('#months-container .newsletter-card')).filter(card => card.style.display !== 'none');
    
    // Pick 1 to 3 random cards to flip at a time so it feels organic
    const numCardsToFlip = Math.floor(Math.random() * 3) + 1;
    const cardsToFlip = [];
    
    for (let i = 0; i < numCardsToFlip; i++) {
        if (visibleCards.length > 0) {
            const randomIndex = Math.floor(Math.random() * visibleCards.length);
            cardsToFlip.push(visibleCards.splice(randomIndex, 1)[0]);
        }
    }
    
    cardsToFlip.forEach(card => {
        const images = card.querySelectorAll('.img-wrapper img');
        if (images.length > 1) {
            let activeIndex = 0;
            // Find current active
            images.forEach((img, index) => {
                if (img.classList.contains('active')) activeIndex = index;
            });
            
            // Remove active from current
            images[activeIndex].classList.remove('active');
            
            // Apply active to next
            const nextIndex = (activeIndex + 1) % images.length;
            images[nextIndex].classList.add('active');
        }
    });
  }, 2000); // Every 2 seconds flip multiple random cards
}

// =========================================
// NEWSLETTER MODAL LOGIC (SINGLE MONTH)
// =========================================

function initializeNewsletterModal() {
    const cards = document.querySelectorAll('#months-container .newsletter-card');
    
    // Add click listener to each card
    cards.forEach((card, index) => {
        card.addEventListener('click', () => {
            openNewsletterModal(card, index);
        });
    });
}

function openNewsletterModal(card, index) {
    const modal = document.getElementById('newsletterModal');
    const container = document.getElementById('newsletterSingleContainer');
    
    if (!modal || !container) return;

    const title = card.querySelector('h3').textContent;
    const desc = card.querySelector('p').textContent;
    const images = card.querySelectorAll('img');
    
    let imgHtml = '';
    
    // Add all images for swiping
    images.forEach(img => {
        imgHtml += `<img src="${img.src}" alt="${img.alt || title}" />`;
    });

    let navButtonsHtml = '';
    // Only show nav buttons if there is more than 1 image
    if (images.length > 1) {
        navButtonsHtml = `
            <button class="img-swipe-btn prev" onclick="scrollModalImages(-1, this)"><i class="fa-solid fa-chevron-left"></i></button>
            <button class="img-swipe-btn next" onclick="scrollModalImages(1, this)"><i class="fa-solid fa-chevron-right"></i></button>
        `;
    }

    let readSectionHtml = '';
    if (title.toLowerCase() === 'january' || index === 0) {
        readSectionHtml = `
            <p><strong>Project Spotlight: Crostini Cafe</strong></p>
            <p>We are thrilled to present our work on the Crostini Cafe for Mrs. Devjani (Civil + Interior). Completed with a budget of 1.2 Cr. over a sprawling 1250 Sq. ft. area, this space features a vibrant, nature-inspired wallpaper backdrop perfectly complemented by elegant golden-accented cafe seating.</p>
            <br>
            <p><strong>Our Services</strong><br>
            <ul>
                <li>Architecture & Interior Design</li>
                <li>Construction & M.E.P</li>
                <li>Landscape & Vastu</li>
                <li>Estimation, Sanction & Completion Drawings</li>
            </ul></p>
            <br>
            <p>As the fastest-growing tech-enabled design partner for your construction needs, ArchitectsHive guarantees a 7-day delivery on blueprints. Connect with us at our Madhu Vihar office to bring your next dream project to life!</p>
        `;
    } else {
        readSectionHtml = `
            <p>Welcome to the ${title} edition of the ArchitectsHive newsletter. In this issue, we dive deep into the essence of "${desc}", exploring the latest trends, our most recent accomplishments, and what the future holds for modern architectural design.</p>
            <br>
            <p>Our dedicated team has been pushing the boundaries of spatial creativity, focusing on sustainable materials, seamless indoor-outdoor transitioning, and bringing a touch of nature into urban environments. We have completed several milestone projects this month that reflect our commitment to excellence.</p>
            <br>
            <p>Stay tuned as we continue to craft spaces that inspire, function flawlessly, and stand the test of time. Thank you for being a part of our journey.</p>
        `;
    }

    container.innerHTML = `
        <div class="newsletter-slide">
            <div class="newsletter-img-carousel-wrapper" style="position: relative; width: 100%; height: 85vh; min-height: 50vh; background: transparent;">
                ${navButtonsHtml}
                <div class="newsletter-slide-img-container" style="width: 100%; height: 100%; display: flex; align-items: stretch; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; -ms-overflow-style: none; scrollbar-width: none;">
                    ${imgHtml}
                </div>
                <div class="scroll-indicator" onclick="this.parentElement.parentElement.querySelector('.newsletter-slide-content-wrapper').scrollIntoView({behavior: 'smooth'})" style="position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 15; cursor: pointer; color: #ffffff; background: rgba(0,0,0,0.5); backdrop-filter: blur(5px); width: 45px; height: 45px; border-radius: 50%; display: flex; justify-content: center; align-items: center; box-shadow: 0 4px 15px rgba(0,0,0,0.4); border: 1px solid rgba(255,255,255,0.1); transition: all 0.3s ease;">
                    <i class="fa-solid fa-chevron-down"></i>
                </div>
            </div>
            <div class="newsletter-slide-content-wrapper">
                <h2 class="newsletter-slide-title">${title}</h2>
                <p class="newsletter-slide-desc">${desc}</p>
                <div class="newsletter-slide-text">
                    ${readSectionHtml}
                </div>
            </div>
        </div>
    `;

    modal.classList.add('show');
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
}

function closeNewsletterModal() {
    const modal = document.getElementById('newsletterModal');
    if (modal) {
        modal.classList.remove('show');
        document.body.style.overflow = ''; // Restore background scrolling
        
        // Clear content after animation
        setTimeout(() => {
            const container = document.getElementById('newsletterSingleContainer');
            if (container) container.innerHTML = '';
        }, 300);
    }
}

// Make globally available
window.openNewsletterModal = openNewsletterModal;
window.closeNewsletterModal = closeNewsletterModal;
window.initializeNewsletterModal = initializeNewsletterModal;

// Custom scroll function for image carousel
window.scrollModalImages = function(direction, btnElement) {
    const wrapper = btnElement.parentElement;
    const container = wrapper.querySelector('.newsletter-slide-img-container');
    if(!container) return;
    
    // Scroll by the width of exactly one image
    const clientWidth = container.clientWidth;
    container.scrollBy({ left: direction * clientWidth, behavior: 'smooth' });
};


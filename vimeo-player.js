(function () {
  "use strict";

  let config = window.VimeoConfig || {};

  let player = null;
  let isInitialized = false;
  let hasScrolled = false;
  let isPermanentlyClosed = false;

  const container = document.getElementById("vimeo-video-container");
  const playerDiv = document.getElementById("vimeo-player");
  const closeBtn = document.getElementById("close-video-btn");

  function checkClosedState() {
    if (config.closePermanently) {
      const closedStatus = localStorage.getItem("vimeo-video-closed");
      isPermanentlyClosed = closedStatus === "true";

      if (isPermanentlyClosed) {
        return true;
      }
    }

    return false;
  }

  function getVimeoId(url) {
    if (!url) {
      console.warn("getVimeoId: Empty URL");
      return null;
    }

    if (config.videoId) {
      return config.videoId.toString();
    }

    url = url.toString().trim();

    let match = url.match(
      /(?:https?:\/\/)?(?:www\.)?(?:player\.)?vimeo\.com\/(?:video\/|channels\/[^\/]+\/|groups\/[^\/]+\/videos\/)?(\d+)/,
    );

    if (match && match[1]) {
      return match[1];
    }

    match = url.match(/(\d+)(?:\?|$)/);
    if (match && match[1]) {
      console.warn("getVimeoId: Using fallback pattern, video ID:", match[1]);
      return match[1];
    }

    console.warn("getVimeoId: Video ID not found in URL:", url);
    return null;
  }

  function waitForVimeoAPI(callback, maxAttempts = 100) {
    if (typeof Vimeo !== "undefined" && Vimeo.Player) {
      callback();
      return;
    }

    let attempts = 0;
    const checkInterval = setInterval(() => {
      attempts++;
      if (typeof Vimeo !== "undefined" && Vimeo.Player) {
        clearInterval(checkInterval);
        callback();
      } else if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
        console.error(
          "Vimeo Player API failed to load after multiple attempts",
        );
        if (container) {
          container.style.display = "none";
        }
      }
    }, 100);
  }

  function initPlayer() {
    if (isInitialized || !container || !playerDiv) return;

    if (window.VimeoConfig) {
      config = window.VimeoConfig;
    }

    if (checkClosedState()) {
      return;
    }

    const videoUrl = (config.videoUrl || "").trim();
    const videoId = getVimeoId(videoUrl);

    if (!videoId) {
      console.error(
        "Vimeo Video: Video URL not configured or Video ID is invalid",
      );
      console.error("Provided video URL:", videoUrl);
      console.error("Config object:", config);
      if (container) {
        container.style.display = "none";
      }
      return;
    }

    waitForVimeoAPI(() => {
      createPlayer(videoId);
    });
  }

  function createPlayer(videoId) {
    const options = {
      id: parseInt(videoId),
      ...config.playerOptions,
    };

    if (config.autoplay) {
      options.autoplay = true;
      options.muted = true;
    }

    if (config.loop) {
      options.loop = true;
    }

    try {
      player = new Vimeo.Player(playerDiv, options);

      player
        .ready()
        .then(() => {
          isInitialized = true;

          container.style.display = "block";
          container.offsetHeight;
          container.classList.add("active");

          if (config.autoplay && !config.autoplayOnScroll) {
            handleAutoplay();
          }
        })
        .catch((error) => {
          console.error("Player initialization error:", error);
        });

      player.on("error", (error) => {
        console.error("Video error:", error);
        if (error.name === "PrivacyError" || error.name === "NotFoundError") {
          container.style.display = "none";
        }
      });
    } catch (error) {
      if (container) {
        container.style.display = "none";
      }
    }
  }

  async function handleAutoplay() {
    if (!player) return;

    try {
      await player.play();
    } catch (error) {
      try {
        await player.setMuted(true);
        await player.play();
      } catch (mutedError) {
        console.warn("Autoplay failed:", mutedError);
      }
    }
  }

  function handleScrollAutoplay() {
    if (hasScrolled || !config.autoplayOnScroll) return;

    window.addEventListener(
      "scroll",
      () => {
        if (!hasScrolled) {
          hasScrolled = true;
          handleAutoplay();
        }
      },
      { once: true },
    );

    document.addEventListener(
      "click",
      () => {
        if (!hasScrolled) {
          hasScrolled = true;
          handleAutoplay();
        }
      },
      { once: true },
    );
  }

  function closeVideo() {
    if (!container) return;

    container.classList.remove("active");
    container.style.display = "none";

    if (player) {
      player.unload().catch(() => {});
    }

    if (config.closePermanently) {
      localStorage.setItem("vimeo-video-closed", "true");
      isPermanentlyClosed = true;
    }
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", closeVideo);
  }

  function waitForConfig(callback, maxAttempts = 100) {
    if (
      window.VimeoConfig &&
      (window.VimeoConfig.videoUrl || window.VimeoConfig.videoId)
    ) {
      config = window.VimeoConfig;
      callback();
      return;
    }

    let attempts = 0;
    const checkInterval = setInterval(() => {
      attempts++;
      if (
        window.VimeoConfig &&
        (window.VimeoConfig.videoUrl || window.VimeoConfig.videoId)
      ) {
        clearInterval(checkInterval);
        config = window.VimeoConfig;
        callback();
      } else if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
        callback();
      } else {
      }
    }, 100);
  }

  function initialize() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        waitForConfig(() => {
          waitForVimeoAPI(() => {
            initPlayer();
            handleScrollAutoplay();
          });
        });
      });
    } else {
      waitForConfig(() => {
        waitForVimeoAPI(() => {
          initPlayer();
          handleScrollAutoplay();
        });
      });
    }
  }

  initialize();

  window.VimeoPlayer = {
    close: closeVideo,
    getPlayer: () => player,
    isInitialized: () => isInitialized,
  };
})();

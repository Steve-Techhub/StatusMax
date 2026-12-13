
document.addEventListener("DOMContentLoaded", function () {

  // GET HTML ELEMENTS

  const photoInput = document.getElementById("photoInput");
  const videoInput = document.getElementById("videoInput");
  const previewArea = document.getElementById("previewArea");
  const emptyMessage = document.getElementById("emptyMessage");
  const shareButton = document.getElementById("shareButton");
  const shareMessage = document.getElementById("shareMessage");

  // QUALITY PROTECTOR ELEMENTS

  const qualityButton = document.getElementById("qualityButton");
  const qualityResult = document.getElementById("qualityResult");

  // VIDEO EDITOR ELEMENTS

  const openEditorButton = document.getElementById("openEditorButton");
  const videoEditor = document.getElementById("videoEditor");
  const editorVideo = document.getElementById("editorVideo");
  const startTime = document.getElementById("startTime");
  const endTime = document.getElementById("endTime");
  const videoDuration = document.getElementById("videoDuration");
  const editorMessage = document.getElementById("editorMessage");
  const previewTrimButton = document.getElementById("previewTrimButton");
  const exportTrimButton = document.getElementById("exportTrimButton");
  const downloadTrimmedVideo = document.getElementById("downloadTrimmedVideo");

  let editorVideoURL = null;
  let trimmedVideoURL = null;
  let trimEnd = 0;
  let exportRecorder = null;
  let exportStream = null;
  let exportChunks = [];


  // GET SELECTED FILES

  function getSelectedFiles() {
    const selectedFiles = [];
    const inputs = [photoInput, videoInput];

    inputs.forEach(function (input) {
      for (let i = 0; i < input.files.length; i++) {
        selectedFiles.push(input.files[i]);
      }
    });

    return selectedFiles;
  }


  // DISPLAY MEDIA PREVIEWS

  function showPreviews() {
    previewArea.innerHTML = "";

    const selectedFiles = getSelectedFiles();

    emptyMessage.style.display =
      selectedFiles.length === 0 ? "block" : "none";

    selectedFiles.forEach(function (file) {
      const card = document.createElement("div");
      card.className = "media-card";

      let media;

      if (file.type.startsWith("image/")) {
        media = document.createElement("img");
      } else if (file.type.startsWith("video/")) {
        media = document.createElement("video");
        media.controls = true;
      } else {
        return;
      }

      media.src = URL.createObjectURL(file);
      media.className = "preview-media";

      const name = document.createElement("p");
      name.textContent = file.name;

      card.appendChild(media);
      card.appendChild(name);
      previewArea.appendChild(card);
    });

    shareMessage.textContent = "";
  }


  photoInput.addEventListener("change", showPreviews);
  videoInput.addEventListener("change", showPreviews);


  // QUALITY PROTECTOR

  qualityButton.addEventListener("click", async function () {
    const selectedFiles = getSelectedFiles();

    if (selectedFiles.length === 0) {
      qualityResult.textContent =
        "Please select a photo or video first.";
      return;
    }

    qualityResult.innerHTML = "";

    for (const file of selectedFiles) {
      const details = document.createElement("div");
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);

      const heading = document.createElement("strong");

      heading.textContent = file.type.startsWith("image/")
        ? "Photo"
        : "Video";

      details.appendChild(heading);

      const fileInfo = document.createElement("p");

      fileInfo.textContent =
        "File: " + file.name +
        " | Format: " + (file.type || "Unknown") +
        " | Size: " + sizeMB + " MB";

      details.appendChild(fileInfo);

      const mediaURL = URL.createObjectURL(file);

      try {
        if (file.type.startsWith("image/")) {
          const img = new Image();
          img.src = mediaURL;

          await img.decode();

          const resolution = document.createElement("p");

          resolution.textContent =
            "Resolution: " +
            img.naturalWidth + " × " +
            img.naturalHeight + " pixels";

          details.appendChild(resolution);

        } else if (file.type.startsWith("video/")) {
          const video = document.createElement("video");
          video.preload = "metadata";
          video.src = mediaURL;

          await new Promise(function (resolve, reject) {
            video.onloadedmetadata = resolve;
            video.onerror = reject;
          });

          const resolution = document.createElement("p");

          resolution.textContent =
            "Resolution: " +
            video.videoWidth + " × " +
            video.videoHeight;

          const duration = document.createElement("p");

          duration.textContent =
            "Duration: " +
            video.duration.toFixed(1) + " seconds";

          details.appendChild(resolution);
          details.appendChild(duration);
        }

      } catch (error) {
        const errorText = document.createElement("p");

        errorText.textContent =
          "Could not read media dimensions.";

        details.appendChild(errorText);

      } finally {
        URL.revokeObjectURL(mediaURL);
      }

      const status = document.createElement("p");

      status.textContent = "Original file unchanged.";

      details.appendChild(status);

      qualityResult.appendChild(details);
    }
  });


  // OPEN VIDEO EDITOR

  openEditorButton.addEventListener("click", function () {
    const selectedFiles = getSelectedFiles();

    const videoFile = selectedFiles.find(function (file) {
      return file.type.startsWith("video/");
    });

    videoEditor.style.display = "block";

    if (!videoFile) {
      editorMessage.textContent =
        "Please upload a video first.";
      return;
    }

    if (editorVideoURL) {
      URL.revokeObjectURL(editorVideoURL);
    }

    editorVideoURL = URL.createObjectURL(videoFile);

    editorVideo.src = editorVideoURL;

    editorMessage.textContent =
      "Loading video information...";

    editorVideo.onloadedmetadata = function () {
      const duration = editorVideo.duration;

      startTime.value = "0";
      endTime.value = duration.toFixed(1);

      startTime.max = duration;
      endTime.max = duration;

      videoDuration.textContent =
        "Total video duration: " +
        duration.toFixed(1) + " seconds";

      editorMessage.textContent =
        "Choose your start and end times.";
    };
  });


  // PREVIEW TRIMMED VIDEO

  previewTrimButton.addEventListener("click", function () {
    const start = Number(startTime.value);
    const end = Number(endTime.value);
    const duration = editorVideo.duration;

    if (!editorVideo.src || !Number.isFinite(duration)) {
      editorMessage.textContent =
        "Please load a video first.";
      return;
    }

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end > duration ||
      start >= end
    ) {
      editorMessage.textContent =
        "Enter valid start and end times.";
      return;
    }

    trimEnd = end;

    editorVideo.pause();

    editorVideo.currentTime = start;

    editorVideo.play().then(function () {
      editorMessage.textContent =
        "Previewing your selected video section.";
    }).catch(function () {
      editorMessage.textContent =
        "Tap the video play button to start.";
    });
  });


  // EXPORT TRIMMED VIDEO

  exportTrimButton.addEventListener("click", async function () {
    const start = Number(startTime.value);
    const end = Number(endTime.value);
    const duration = editorVideo.duration;

    if (!editorVideo.src || !Number.isFinite(duration)) {
      editorMessage.textContent = "Load a video first.";
      return;
    }

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end > duration ||
      start >= end
    ) {
      editorMessage.textContent =
        "Enter valid start and end times.";
      return;
    }

    if (
      typeof editorVideo.captureStream !== "function" ||
      typeof MediaRecorder === "undefined"
    ) {
      editorMessage.textContent =
        "Video export is not supported by this browser.";
      return;
    }

    try {
      exportTrimButton.disabled = true;
      downloadTrimmedVideo.hidden = true;

      editorVideo.pause();

      editorMessage.textContent =
        "Preparing video export...";

      await new Promise(function (resolve, reject) {
        editorVideo.addEventListener("seeked", resolve, { once: true });
        editorVideo.addEventListener("error", reject, { once: true });
        editorVideo.currentTime = start;
      });

      exportStream = editorVideo.captureStream();
      exportChunks = [];

      const mimeTypes = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm"
      ];

      let supportedType = "";

      for (let i = 0; i < mimeTypes.length; i++) {
        if (MediaRecorder.isTypeSupported(mimeTypes[i])) {
          supportedType = mimeTypes[i];
          break;
        }
      }

      if (supportedType) {
        exportRecorder = new MediaRecorder(exportStream, {
          mimeType: supportedType
        });
      } else {
        exportRecorder = new MediaRecorder(exportStream);
      }

      exportRecorder.ondataavailable = function (event) {
        if (event.data.size > 0) {
          exportChunks.push(event.data);
        }
      };

      exportRecorder.onstop = function () {
        const blob = new Blob(exportChunks, {
          type: exportRecorder.mimeType || "video/webm"
        });

        for (const streamTrack of exportStream.getTracks()) {
          streamTrack.stop();
        }

        exportStream = null;

        if (blob.size === 0) {
          editorMessage.textContent =
            "Export failed. Please try again.";

          exportTrimButton.disabled = false;
          return;
        }

        if (trimmedVideoURL) {
          URL.revokeObjectURL(trimmedVideoURL);
        }

        trimmedVideoURL = URL.createObjectURL(blob);

        downloadTrimmedVideo.href = trimmedVideoURL;

        downloadTrimmedVideo.download =
          "StatusMax-trimmed-video.webm";

        downloadTrimmedVideo.textContent =
          "Download Trimmed Video";

        downloadTrimmedVideo.hidden = false;

        editorMessage.textContent =
          "Your trimmed video is ready!";

        exportTrimButton.disabled = false;
        exportRecorder = null;
      };

      exportRecorder.onerror = function () {
        editorMessage.textContent =
          "Video export encountered an error.";

        exportTrimButton.disabled = false;
      };

      trimEnd = end;

      exportRecorder.start(250);

      await editorVideo.play();

      editorMessage.textContent =
        "Exporting video... Keep this page open.";

    } catch (error) {
      if (
        exportRecorder &&
        exportRecorder.state === "recording"
      ) {
        exportRecorder.stop();
      } else {
        if (exportStream) {
          const tracks = exportStream.getTracks();

          for (const streamTrack of tracks) {
            streamTrack.stop();
          }

          exportStream = null;
        }

        exportTrimButton.disabled = false;

        editorMessage.textContent =
          "Unable to export. Please try again in Chrome.";
      }
    }
  });


  // STOP PLAYBACK OR EXPORT AT SELECTED END TIME

  editorVideo.addEventListener("timeupdate", function () {
    if (
      trimEnd > 0 &&
      editorVideo.currentTime >= trimEnd
    ) {
      editorVideo.pause();

      trimEnd = 0;

      if (
        exportRecorder &&
        exportRecorder.state === "recording"
      ) {
        exportRecorder.stop();
      } else {
        editorVideo.currentTime = Number(endTime.value);
      }
    }
  });


  // WHATSAPP SHARING

  shareButton.addEventListener("click", async function () {
    const selectedFiles = getSelectedFiles();

    if (selectedFiles.length === 0) {
      shareMessage.textContent =
        "Please select a photo or video first.";
      return;
    }

    if (!navigator.share || !navigator.canShare) {
      shareMessage.textContent =
        "Your browser does not support sharing files. Please use Chrome on Android.";
      return;
    }

    const shareData = {
      files: selectedFiles,
      title: "StatusMax",
      text: "Sharing media from StatusMax"
    };

    if (!navigator.canShare({ files: selectedFiles })) {
      shareMessage.textContent =
        "Your browser cannot share these files directly.";
      return;
    }

    try {
      await navigator.share(shareData);

      shareMessage.textContent =
        "Sharing completed or handed over to your selected app.";

    } catch (error) {
      if (error.name === "AbortError") {
        shareMessage.textContent = "Sharing cancelled.";
      } else {
        shareMessage.textContent =
          "Unable to share. Please try again.";
      }
    }
  });

});

// REGISTER STATUSMAX SERVICE WORKER

if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker
      .register("./service-worker.js")
      .then(function (registration) {
        console.log(
          "StatusMax offline support is ready!",
          registration
        );
      })
      .catch(function (error) {
        console.error(
          "Service Worker registration failed:",
          error
        );
      });
  });
}


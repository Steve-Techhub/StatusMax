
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

  // FFMPEG INITIALIZATION

  
  // FFMPEG INITIALIZATION

  let ffmpeg = null;
  let ffmpegReady = false;

  async function loadFFmpeg() {
    if (ffmpegReady) return;

    if (
      typeof FFmpegWASM === "undefined" ||
      !FFmpegWASM.FFmpeg
    ) {
      throw new Error("FFmpeg engine could not be found.");
    }

    ffmpeg = new FFmpegWASM.FFmpeg();

    const baseURL =
      "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd";

    await ffmpeg.load({
      coreURL: baseURL + "/ffmpeg-core.js",
      wasmURL: baseURL + "/ffmpeg-core.wasm"
    });

    ffmpegReady = true;
  }


  // ACTUAL VIDEO PROCESSING - CRF 20

  /** @param {File} file */
  async function processVideo(file) {

    await loadFFmpeg();

    const inputName = "input_video.mp4";
    const outputName = "protected_video.mp4";

    try {

      try {
        await ffmpeg.deleteFile(inputName);
      } catch (error) {}

      try {
        await ffmpeg.deleteFile(outputName);
      } catch (error) {}

      await ffmpeg.writeFile(
        inputName,
        new Uint8Array(await file.arrayBuffer())
      );

      const exitCode = await ffmpeg.exec([
        "-i", inputName,

        "-map", "0:v:0",
        "-map", "0:a?",

        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", "20",

        "-pix_fmt", "yuv420p",

        "-c:a", "aac",
        "-b:a", "128k",

        "-movflags", "+faststart",

        outputName
      ]);

      if (exitCode !== 0) {
        throw new Error(
          "Video encoding failed. Exit code: " + exitCode
        );
      }

      const output = await ffmpeg.readFile(outputName);

      if (!output || output.length === 0) {
        throw new Error("The processed video is empty.");
      }

      return new File(
        [output],
        "StatusMax_Protected.mp4",
        { type: "video/mp4" }
      );

    } finally {

      try {
        await ffmpeg.deleteFile(inputName);
      } catch (error) {}

      try {
        await ffmpeg.deleteFile(outputName);
      } catch (error) {}

    }
  }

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
        "Please select a video first.";
      return;
    }

    qualityButton.disabled = true;
    qualityResult.innerHTML = "";

    const heading = document.createElement("h3");
    heading.textContent = "Video Quality Protection";
    qualityResult.appendChild(heading);

    // PROCESSING WAITING MESSAGE

    const waitingMessage = document.createElement("p");

    waitingMessage.textContent =
      "Please wait, your video is processing...";

    waitingMessage.style.color = "#16a34a";
    waitingMessage.style.fontWeight = "bold";
    waitingMessage.style.margin = "10px 0";

    qualityResult.appendChild(waitingMessage);

    let videoCount = 0;
    let processedVideoCount = 0;

    try {

      for (const file of selectedFiles) {

        const details = document.createElement("div");

        const sizeMB =
          (file.size / (1024 * 1024)).toFixed(2);

        const title = document.createElement("strong");

        title.textContent = file.type.startsWith("video/")
          ? "Video Quality Report"
          : "Photo Quality Report";

        details.appendChild(title);

        const fileInfo = document.createElement("p");

        fileInfo.textContent =
          "File: " + file.name +
          " | Format: " + (file.type || "Unknown") +
          " | Size: " + sizeMB + " MB";

        details.appendChild(fileInfo);

        const mediaURL = URL.createObjectURL(file);

        try {

          if (file.type.startsWith("video/")) {

            videoCount++;

            const video = document.createElement("video");
            video.preload = "metadata";

            await new Promise(function (resolve, reject) {
              video.onloadedmetadata = resolve;
              video.onerror = reject;
              video.src = mediaURL;
            });

            const width = video.videoWidth;
            const height = video.videoHeight;
            const duration = video.duration;

            const resolution = document.createElement("p");

            resolution.textContent =
              "Resolution: " + width + " × " +
              height + " pixels";

            details.appendChild(resolution);

            const durationInfo = document.createElement("p");

            durationInfo.textContent =
              "Duration: " + duration.toFixed(1) +
              " seconds";

            details.appendChild(durationInfo);

            if (duration > 0) {

              const bitrate =
                (file.size * 8 / duration / 1000000).toFixed(2);

              const bitrateInfo = document.createElement("p");

              bitrateInfo.textContent =
                "Estimated average bitrate: " +
                bitrate + " Mbps";

              details.appendChild(bitrateInfo);
            }

            const recommendation = document.createElement("p");

            recommendation.textContent =
              Math.min(width, height) >= 1080
                ? "Resolution assessment: Good. Avoid unnecessary resizing."
                : "Resolution assessment: Below 1080 pixels on its shorter dimension. Avoid artificially enlarging it.";

            details.appendChild(recommendation);

            const protection = document.createElement("p");

            protection.textContent =
              "Preparing your video. Please wait...";

            details.appendChild(protection);

            // PROCESS VIDEO USING CRF 20

            const processedFile = await processVideo(file);

            processedVideoCount++;

            protection.textContent =
              "Video preparation completed! Your processed video is ready.";

            // DOWNLOAD BUTTON

            const downloadLink = document.createElement("a");

            const protectedURL =
              URL.createObjectURL(processedFile);

            downloadLink.href = protectedURL;
            downloadLink.download = processedFile.name;
            downloadLink.textContent = "Download Protected Video";
            downloadLink.style.display = "block";
            downloadLink.style.margin = "10px 0";

            details.appendChild(downloadLink);

            // GREEN SHARE BUTTON

            const shareProtectedButton =
              document.createElement("button");

            shareProtectedButton.type = "button";
            shareProtectedButton.textContent =
              "Share Protected Video";

            shareProtectedButton.style.display = "block";
            shareProtectedButton.style.margin = "10px 0";
            shareProtectedButton.style.backgroundColor = "#25D366";
            shareProtectedButton.style.color = "#ffffff";
            shareProtectedButton.style.border = "none";
            shareProtectedButton.style.padding = "12px 20px";
            shareProtectedButton.style.borderRadius = "8px";
            shareProtectedButton.style.fontWeight = "bold";
            shareProtectedButton.style.cursor = "pointer";

            shareProtectedButton.addEventListener(
              "click",
              async function () {

                if (!navigator.share || !navigator.canShare) {
                  alert("Sharing is not supported by this browser.");
                  return;
                }

                const shareData = {
                  files: [processedFile],
                  title: "StatusMax Protected Video",
                  text: "Video prepared with StatusMax."
                };

                if (!navigator.canShare({
                  files: [processedFile]
                })) {
                  alert("Your browser cannot share this video.");
                  return;
                }

                try {
                  await navigator.share(shareData);
                } catch (error) {
                  if (error.name !== "AbortError") {
                    alert("Unable to share video. Please try again.");
                  }
                }
              }
            );

            details.appendChild(shareProtectedButton);

            const warning = document.createElement("p");

            warning.textContent =
              "Note: WhatsApp may still compress your video when uploading it to Status.";

            details.appendChild(warning);

          } else if (file.type.startsWith("image/")) {

            const img = new Image();
            img.src = mediaURL;

            await img.decode();

            const resolution = document.createElement("p");

            resolution.textContent =
              "Resolution: " + img.naturalWidth +
              " × " + img.naturalHeight + " pixels";

            details.appendChild(resolution);

            const protection = document.createElement("p");

            protection.textContent =
              "Original photo preserved without resizing.";

            details.appendChild(protection);
          }

        } catch (error) {

          const errorText = document.createElement("p");

          errorText.textContent =
            "Processing failed: " +
            (error.message || String(error));

          details.appendChild(errorText);

        } finally {
          URL.revokeObjectURL(mediaURL);
        }

        qualityResult.appendChild(details);

        const divider = document.createElement("hr");
        qualityResult.appendChild(divider);
      }

      const finalMessage = document.createElement("p");

      finalMessage.textContent = videoCount > 0
        ? processedVideoCount === videoCount
          ? "Video preparation finished! Use Share Protected Video to share your processed video."
          : processedVideoCount + " of " + videoCount +
            " videos were successfully prepared. Check the error messages above."
        : "Photo analysis complete! Your original photos remain unchanged.";

      // REMOVE WAITING MESSAGE WHEN PROCESSING FINISHES

      waitingMessage.remove();

      qualityResult.appendChild(finalMessage);

    } catch (error) {

      qualityResult.textContent =
        "Something went wrong: " +
        (error.message || String(error));

    } finally {
      qualityButton.disabled = false;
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

  // WHATSAPP SHARING - ORIGINAL SELECTED FILES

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

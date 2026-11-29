(() => {
  const media = {
    overview: { count: 16, type: "video/mp4" },
    supplementary: { count: 10, type: "application/pdf" },
  };
  const pending = new Map();
  const urls = new Map();

  window.DreamLiteMediaPart = (name, index, encoded) => {
    const parts = pending.get(name);
    if (!parts) return;
    const decoded = atob(encoded);
    const bytes = new Uint8Array(decoded.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = decoded.charCodeAt(i);
    parts[index] = bytes;
  };

  function readPart(name, index) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const part = String(index).padStart(2, "0");
      script.src = "assets/offline/" + name + "-" + part + ".js";
      script.onload = () => {
        script.remove();
        resolve();
      };
      script.onerror = () => {
        script.remove();
        reject(new Error("Could not read " + name + " part " + part));
      };
      document.head.append(script);
    });
  }

  async function assemble(name) {
    const { count, type } = media[name];
    const parts = Array(count).fill(null);
    pending.set(name, parts);
    try {
      for (let i = 0; i < count; i += 4) {
        const batch = [];
        for (let j = i; j < Math.min(i + 4, count); j++) batch.push(readPart(name, j));
        await Promise.all(batch);
      }
      if (parts.some(part => !part)) throw new Error("Incomplete " + name);
      return URL.createObjectURL(new Blob(parts, { type }));
    } finally {
      pending.delete(name);
    }
  }

  function getUrl(name) {
    if (!urls.has(name)) {
      urls.set(name, assemble(name).catch(error => {
        urls.delete(name);
        throw error;
      }));
    }
    return urls.get(name);
  }

  const video = document.getElementById("overview-video");
  getUrl("overview").then(url => {
    video.src = url;
  }).catch(() => {
    const link = document.createElement("a");
    link.href = "https://github.com/Carlofkl/DreamLite2-project/releases/download/site-media/overview.mp4";
    link.textContent = "Open the project video online";
    video.after(link);
  });

  const supplement = document.getElementById("supplementary-download");
  supplement.addEventListener("click", async event => {
    if (supplement.protocol === "blob:") return;
    event.preventDefault();
    if (supplement.getAttribute("aria-busy") === "true") return;
    supplement.setAttribute("aria-busy", "true");
    try {
      supplement.href = await getUrl("supplementary");
      supplement.click();
    } catch {
      location.assign(supplement.href);
    } finally {
      supplement.removeAttribute("aria-busy");
    }
  });
})();

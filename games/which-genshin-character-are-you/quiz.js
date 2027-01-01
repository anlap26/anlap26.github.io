/* Which Genshin character are you? Quiz with a shareable result card drawn in the browser. */
(function () {
  "use strict";
  var root = document.getElementById("qz");
  if (!root) return;

  var RESULTS = {
    zhongli: { name: "Zhongli", title: "The calm keeper of contracts", colors: ["#3b2a14", "#c8923a"], symbol: "◆", traits: ["Calm", "Reliable", "Patient"], text: "You are the steady one people turn to when plans fall apart. You keep your word, think long term and rarely rush. Like Zhongli, you value history, good tea and promises that are kept." },
    hutao: { name: "Hu Tao", title: "The playful spark", colors: ["#3a1220", "#e0556b"], symbol: "✿", traits: ["Playful", "Brave", "Warm-hearted"], text: "You bring jokes and energy wherever you go, even when things get serious. You are not afraid of odd topics and you care deeply about the people around you. Like Hu Tao, you find joy in every day." },
    venti: { name: "Venti", title: "The carefree bard", colors: ["#0f3330", "#5fd0a8"], symbol: "♪", traits: ["Carefree", "Creative", "Cheerful"], text: "You love music, stories and doing things your own way. Rules matter less to you than a good song and good company. Like Venti, you make life feel lighter for everyone nearby." },
    raiden: { name: "Raiden Shogun", title: "The focused leader", colors: ["#22143f", "#9a7bff"], symbol: "⚡", traits: ["Determined", "Disciplined", "Strong-willed"], text: "When you decide on a goal, you follow it through. You like order, clear plans and results. Like the Raiden Shogun, you stand firm, and you are learning that changing your mind can be a strength too." },
    kazuha: { name: "Kaedehara Kazuha", title: "The gentle wanderer", colors: ["#3a1a14", "#f08a6a"], symbol: "🍁", traits: ["Gentle", "Thoughtful", "Adventurous"], text: "You notice small things: the wind, the mood of a room, how a friend feels. You like freedom and travel, and you stay kind even after hard times. Like Kazuha, you follow where the wind takes you." },
    furina: { name: "Furina", title: "The dramatic star", colors: ["#0f2346", "#6fb7ff"], symbol: "★", traits: ["Expressive", "Charming", "Surprising"], text: "You know how to make an entrance and keep people watching. Behind the show there is a thoughtful person who feels things deeply. Like Furina, you are more than the role you play." },
    nahida: { name: "Nahida", title: "The curious dreamer", colors: ["#12331a", "#9be07a"], symbol: "☘", traits: ["Curious", "Kind", "Wise"], text: "You ask questions, love learning and enjoy helping others understand the world. You are gentle but smarter than people expect. Like Nahida, you see wonder in small things." },
    neuvillette: { name: "Neuvillette", title: "The fair judge", colors: ["#0d2438", "#7fc4e8"], symbol: "⚖", traits: ["Fair", "Honest", "Reserved"], text: "You listen to every side before you decide, and you care about doing what is right. You may seem quiet, but your feelings run deep. Like Neuvillette, you value justice and honesty." },
    xiao: { name: "Xiao", title: "The lone protector", colors: ["#0f2a2a", "#4fc2b0"], symbol: "☾", traits: ["Independent", "Loyal", "Quiet"], text: "You do not need a crowd to feel strong. You protect the people you care about without asking for thanks. Like Xiao, you keep your distance at first, but you are a true friend." },
    yoimiya: { name: "Yoimiya", title: "The sunny friend", colors: ["#3d2208", "#ffb347"], symbol: "✸", traits: ["Friendly", "Optimistic", "Energetic"], text: "You make friends easily and love bringing people together. You are the one who plans the fun and cheers everyone up. Like Yoimiya, you light up the room like fireworks." }
  };

  var QUESTIONS = [
    { q: "Your ideal day off looks like…", a: [
      ["A quiet walk and a cup of tea", { zhongli: 2, neuvillette: 1 }],
      ["A party with music and friends", { yoimiya: 2, hutao: 1 }],
      ["Exploring somewhere I have never been", { kazuha: 2, venti: 1 }],
      ["Finishing a big project I care about", { raiden: 2, xiao: 1 }]
    ] },
    { q: "A friend is upset. What do you do?", a: [
      ["Listen carefully and give fair advice", { neuvillette: 2, nahida: 1 }],
      ["Make them laugh until they forget it", { hutao: 2, yoimiya: 1 }],
      ["Sit with them quietly, no words needed", { xiao: 2, kazuha: 1 }],
      ["Offer calm, practical help", { zhongli: 2, raiden: 1 }]
    ] },
    { q: "Pick a place in Teyvat to visit.", a: [
      ["A busy festival with fireworks", { yoimiya: 2, furina: 1 }],
      ["A stage in front of a big audience", { furina: 2, venti: 1 }],
      ["A library full of old stories", { nahida: 2, zhongli: 1 }],
      ["A mountain top with a strong wind", { xiao: 2, kazuha: 1 }]
    ] },
    { q: "How do your friends describe you?", a: [
      ["The reliable one", { zhongli: 2, neuvillette: 1 }],
      ["The funny one", { hutao: 2, venti: 1 }],
      ["The dreamer", { nahida: 2, kazuha: 1 }],
      ["The leader", { raiden: 2, furina: 1 }]
    ] },
    { q: "You find a mysterious map. You…", a: [
      ["Study it carefully before doing anything", { neuvillette: 2, nahida: 1 }],
      ["Set off right away, alone if needed", { xiao: 2, kazuha: 1 }],
      ["Turn it into a fun treasure hunt with friends", { yoimiya: 2, hutao: 1 }],
      ["Plan the route and stick to the plan", { raiden: 2, zhongli: 1 }]
    ] },
    { q: "Pick a soundtrack for your life.", a: [
      ["A soft song on a lyre", { venti: 2, kazuha: 1 }],
      ["A grand orchestral theme", { furina: 2, raiden: 1 }],
      ["Playful drums and laughter", { hutao: 2, yoimiya: 1 }],
      ["Calm rain on a window", { neuvillette: 2, nahida: 1 }]
    ] },
    { q: "What matters most to you?", a: [
      ["Keeping promises", { zhongli: 2, neuvillette: 1 }],
      ["Freedom", { venti: 2, kazuha: 1 }],
      ["Reaching my goals", { raiden: 2, xiao: 1 }],
      ["Making people happy", { yoimiya: 2, furina: 1 }]
    ] },
    { q: "At a group event, you are usually…", a: [
      ["On stage or in the centre", { furina: 2, yoimiya: 1 }],
      ["Telling stories in a corner with friends", { venti: 2, nahida: 1 }],
      ["Watching quietly and noticing details", { xiao: 1, neuvillette: 2 }],
      ["Making sure everything goes well", { zhongli: 1, raiden: 2 }]
    ] }
  ];

  var ORDER = Object.keys(RESULTS);
  var answers = [];
  var step = 0;
  var stage = document.getElementById("qz-stage");
  var resultBox = document.getElementById("qz-result");

  function renderQuestion() {
    var item = QUESTIONS[step];
    var html = '<div class="qz-progress"><span>Question ' + (step + 1) + ' of ' + QUESTIONS.length + '</span><span>' + Math.round(step / QUESTIONS.length * 100) + '%</span></div>' +
      '<div class="gr-bar" aria-hidden="true"><i style="width:' + (step / QUESTIONS.length * 100) + '%"></i></div>' +
      '<h2 class="qz-q" id="qz-q">' + item.q + '</h2><div class="qz-options" role="group" aria-labelledby="qz-q">';
    item.a.forEach(function (opt, i) {
      html += '<button type="button" data-i="' + i + '">' + opt[0] + '</button>';
    });
    html += '</div>';
    if (step > 0) html += '<div class="qz-back"><button type="button" class="gr-btn ghost" id="qz-back">Back</button></div>';
    stage.innerHTML = html;
    stage.querySelectorAll(".qz-options button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        answers[step] = Number(btn.dataset.i);
        step++;
        if (step >= QUESTIONS.length) showResult(score());
        else renderQuestion();
        stage.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    });
    var back = document.getElementById("qz-back");
    if (back) back.addEventListener("click", function () { step--; renderQuestion(); });
  }

  function score() {
    var s = {};
    ORDER.forEach(function (k) { s[k] = 0; });
    answers.forEach(function (choice, qi) {
      var pts = QUESTIONS[qi].a[choice][1];
      Object.keys(pts).forEach(function (k) { s[k] += pts[k]; });
    });
    return ORDER.slice().sort(function (a, b) { return s[b] - s[a] || ORDER.indexOf(a) - ORDER.indexOf(b); }).map(function (k) { return { key: k, score: s[k] }; });
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    var words = text.split(" ");
    var line = "";
    var lines = [];
    words.forEach(function (w) {
      var test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    if (maxLines && lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,]?$/, "…"); }
    lines.forEach(function (l, i) { ctx.fillText(l, x, y + i * lineHeight); });
    return lines.length;
  }

  function drawCard(canvas, key, runners) {
    var r = RESULTS[key];
    var W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, r.colors[0]);
    g.addColorStop(1, "#07080f");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(W * 0.8, H * 0.15, 20, W * 0.8, H * 0.15, 520);
    glow.addColorStop(0, r.colors[1] + "aa");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255, 214, 120, 0.55)";
    ctx.lineWidth = 6;
    ctx.strokeRect(40, 40, W - 80, H - 80);

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd98a";
    ctx.font = "700 40px Outfit, sans-serif";
    ctx.fillText("WHICH GENSHIN CHARACTER ARE YOU?", W / 2, 170);

    ctx.fillStyle = r.colors[1];
    ctx.beginPath();
    ctx.arc(W / 2, 420, 170, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#07080f";
    ctx.font = "700 190px Outfit, sans-serif";
    ctx.fillText(r.symbol, W / 2, 485);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 110px Oxanium, Outfit, sans-serif";
    ctx.fillText(r.name, W / 2, 730);
    ctx.fillStyle = "#ffd98a";
    ctx.font = "600 52px Outfit, sans-serif";
    ctx.fillText(r.title, W / 2, 805);

    var tx = W / 2 - (r.traits.length - 1) * 170;
    r.traits.forEach(function (t, i) {
      var cx = tx + i * 340;
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 3;
      var w = 300;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - w / 2, 860, w, 76, 38); else ctx.rect(cx - w / 2, 860, w, 76);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 40px Outfit, sans-serif";
      ctx.fillText(t, cx, 912);
    });

    ctx.fillStyle = "#e6ecff";
    ctx.font = "420 40px Outfit, sans-serif";
    wrapText(ctx, r.text, W / 2, 1020, 880, 54, 4);

    if (runners && runners.length) {
      ctx.fillStyle = "#b9c6ea";
      ctx.font = "420 34px Outfit, sans-serif";
      ctx.fillText("Close matches: " + runners.map(function (k) { return RESULTS[k].name; }).join(" · "), W / 2, 1230);
    }
    ctx.fillStyle = "#ffd98a";
    ctx.font = "700 40px Outfit, sans-serif";
    ctx.fillText("plibli.com/which-genshin-character-are-you", W / 2, 1285);
  }

  function showResult(ranked, fromLink) {
    var top = ranked[0].key;
    var runners = ranked.slice(1, 3).map(function (x) { return x.key; });
    var r = RESULTS[top];
    stage.hidden = true;
    resultBox.hidden = false;
    resultBox.innerHTML = '<div class="qz-result">' +
      '<div class="qz-card-wrap"><canvas id="qz-canvas" width="1080" height="1350" role="img" aria-label="Result card: you are ' + r.name + '"></canvas>' +
      '<div class="gr-actions"><button type="button" id="qz-share">Share result</button><button type="button" class="ghost" id="qz-download">Save card</button><button type="button" class="ghost" id="qz-copy">Copy link</button><button type="button" class="ghost" id="qz-again">Try again</button></div>' +
      '<p class="gr-note" id="qz-status" role="status"></p></div>' +
      '<div class="qz-result-text"><h2>You are ' + r.name + '</h2><p><b>' + r.title + '.</b> ' + r.text + '</p>' +
      '<ul class="qz-traits">' + r.traits.map(function (t) { return "<li>" + t + "</li>"; }).join("") + '</ul>' +
      '<p class="qz-runners">Close matches: ' + runners.map(function (k) { return RESULTS[k].name; }).join(", ") + '</p></div></div>';
    var canvas = document.getElementById("qz-canvas");
    var draw = function () { drawCard(canvas, top, runners); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw); else draw();
    var url = location.origin + location.pathname + "?r=" + top;
    try { history.replaceState(null, "", "?r=" + top); } catch (e) {}
    var shareText = "I got " + r.name + " in the \"Which Genshin character are you?\" quiz on Plibli. Who are you?";
    var status = document.getElementById("qz-status");
    document.getElementById("qz-share").addEventListener("click", function () {
      canvas.toBlob(function (blob) {
        var file = blob ? new File([blob], "plibli-genshin-quiz-" + top + ".png", { type: "image/png" }) : null;
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], text: shareText, url: url }).catch(function () {});
        } else if (navigator.share) {
          navigator.share({ text: shareText, url: url }).catch(function () {});
        } else if (navigator.clipboard) {
          navigator.clipboard.writeText(shareText + " " + url).then(function () { status.textContent = "Result text and link copied."; });
        }
      }, "image/png");
    });
    document.getElementById("qz-download").addEventListener("click", function () {
      canvas.toBlob(function (blob) {
        if (!blob) return;
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "plibli-genshin-quiz-" + top + ".png";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      }, "image/png");
    });
    document.getElementById("qz-copy").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { status.textContent = "Link copied."; });
    });
    document.getElementById("qz-again").addEventListener("click", function () {
      answers = []; step = 0;
      resultBox.hidden = true; stage.hidden = false;
      try { history.replaceState(null, "", location.pathname); } catch (e) {}
      renderQuestion();
    });
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "quiz-genshin-result-" + top, event: true });
  }

  var param = new URLSearchParams(location.search).get("r");
  if (param && RESULTS[param]) {
    var others = ORDER.filter(function (k) { return k !== param; });
    showResult([{ key: param }].concat(others.slice(0, 2).map(function (k) { return { key: k }; })), true);
    resultBox.querySelector(".qz-runners").textContent = "Shared result. Take the quiz to find your own match.";
  } else {
    renderQuestion();
  }
})();

function initLabs(sfx) {
  "use strict";
  const $ = id => document.getElementById(id);
  const num = n => String(n).padStart(2, "0");
  const button = () => {
    const b = document.createElement("button");
    b.type = "button";
    return b;
  };

  // Keep native Enter/Space and Tab. Arrow keys also step through wrapped rows.
  function enableArrows(group) {
    group.onkeydown = e => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const items = [...group.querySelectorAll("button")];
      const i = items.indexOf(e.target);
      if (i < 0) return;
      const prev = (i + items.length - 1) % items.length;
      const next = (i + 1) % items.length;
      const to = {ArrowLeft:prev, ArrowUp:prev, ArrowRight:next, ArrowDown:next, Home:0, End:items.length - 1}[e.key];
      if (to === undefined) return;
      e.preventDefault();
      items[to].focus();
      items[to].click();
    };
  }

  function setupBatch() {
    // Stage name, system, contract, check, owner, successful event.
    const stages = [
      ["Source", "Upstream feed", "The source sends sales.dat and sales.ctl each night.", "Business date = today", "Upstream team", "Sales export started"],
      ["Landing", "S3", "The data file lands in s3://landing/sales/.", "sales.dat exists for today", "Platform", "Data file received"],
      ["File check", "Trigger", "The job waits for the control file before reading the data.", "exists(sales.dat) AND exists(sales.ctl)", "Data engineering", "Both files present"],
      ["Validate", "Count gate", "A partial file goes to quarantine. The previous partition stays live.", "count(sales.dat) = ctl.record_count", "Data engineering", "12,480 rows match control"],
      ["Graph", "Ab Initio", "Clean and join the validated records in staging.", "Graph exit code = 0", "Data engineering", "Staging ready"],
      ["Redshift", "Swap load", "Replace the live partition only after the staging load succeeds.", "Partition swap committed", "Data engineering", "Partition committed"],
      ["Health post", "Teams", "Send one completion summary to the support team.", "Message delivered", "Support", "Summary posted"]
    ];
    const faults = {
      late: {
        at:2, reason:"sales.ctl is missing. Downstream work is on hold.",
        fix:"The control file arrived. Resume at the file check."
      },
      count: {
        at:3, reason:"12,402 rows arrived instead of 12,480. The file is in quarantine.",
        fix:"The source sent a replacement file. Start a new run and repeat every check."
      },
      region: {
        at:5, reason:"The primary region is offline. The partition swap never started.",
        fix:"Restore Redshift from a snapshot in the standby region and replay the replicated S3 data."
      }
    };
    const lane = $("lane");
    const scenarios = document.querySelectorAll("#brun, #data [data-f]");
    let timer, fault, busy, runs, rows, quarantined, errors;
    const nodes = stages.map(([name, system], i) => {
      const b = button();
      b.className = "node";
      b.setAttribute("aria-controls", "inspector");
      b.innerHTML = `<span class="n">${num(i+1)}</span><b>${name}</b><small>${system}</small>`;
      b.onclick = () => { inspect(i); sfx.stage(i); };
      lane.append(b);
      return b;
    });
    enableArrows(lane);

    function inspect(i) {
      const [name, system, contract, check, owner] = stages[i];
      nodes.forEach((node, j) => node.setAttribute("aria-pressed", j === i));
      $("ilab").textContent = `Stage ${num(i+1)} / ${system}`;
      $("iname").textContent = name;
      $("icontract").textContent = contract;
      $("icheck").textContent = check;
      $("iowner").textContent = owner;
      $("ierror").textContent = errors[i] || "None recorded";
    }

    function mark(i, state) {
      const node = nodes[i];
      node.dataset.state = state;
      const symbol = {waiting:num(i+1), running:"…", passed:"✓", blocked:"!", restoring:"↻"};
      node.firstElementChild.textContent = symbol[state];
      node.setAttribute("aria-label", `${i+1}. ${stages[i][0]}, ${stages[i][1]}, ${state}`);
    }

    function log(tag, message, state = "") {
      const list = $("bevents");
      const entry = document.createElement("li");
      entry.dataset.state = state;
      const label = document.createElement("span");
      label.textContent = tag;
      entry.append(label, message);
      list.append(entry);
      if (list.childElementCount > 5) list.firstElementChild.remove();
    }

    function status(state, message) {
      $("pill").dataset.state = state;
      $("pill").textContent = state.toUpperCase();
      $("gatev").textContent = message;
      $("cr").textContent = String(runs).padStart(3, "0");
      $("cq").textContent = quarantined;
      $("cl").textContent = rows.toLocaleString("en-IN");
      // aria-disabled keeps focus on the triggering button during playback.
      busy = state === "running" || state === "restoring";
      for (const b of scenarios) b.setAttribute("aria-disabled", busy);
      $("brec").setAttribute("aria-disabled", state !== "blocked");
    }

    function advance(i, recovering = false) {
      const standby = recovering && fault === faults.region;
      mark(i, standby && i === 5 ? "restoring" : "running");
      sfx.tick(i);
      timer = setTimeout(() => {
        if (!recovering && fault?.at === i) {
          mark(i, "blocked");
          if (fault === faults.count) quarantined++;
          errors[i] = fault.reason;
          inspect(i);
          log(num(i+1), fault.reason, "blocked");
          status("blocked", `${fault.reason} Choose Recover to continue.`);
          sfx.fail();
          return;
        }
        mark(i, "passed");
        if (errors[i]) { errors[i] = ""; inspect(i); }
        log(num(i+1), standby && i === 5 ? "Standby load committed" : stages[i][5], "passed");
        if (i + 1 < stages.length) return advance(i+1, recovering);
        rows += 12480;
        status("passed", `12,480 rows loaded${standby ? " in the standby region" : ""}. The team received one summary.`);
        fault = null;
        sfx.ok();
      }, standby && i === 5 ? 1600 : 420);
    }

    function start(scenario) {
      if (busy) return;
      fault = faults[scenario];
      runs++;
      nodes.forEach((_, i) => mark(i, "waiting"));
      log("Run", `Batch ${num(runs)} started`);
      status("running", `Batch ${num(runs)} is running.`);
      advance(0);
    }

    for (const b of scenarios) b.onclick = () => start(b.dataset.f);
    $("brec").onclick = () => {
      if (busy || !fault) return;
      log("Fix", fault.fix, "restoring");
      status("restoring", fault.fix);
      if (fault === faults.region) sfx.warn();
      // Quarantine invalidates the whole input. Other faults can retry in place.
      if (fault === faults.count) timer = setTimeout(() => {
        busy = false;
        start();
      }, 1100);
      else advance(fault.at, true);
    };
    function reset() {
      clearTimeout(timer);
      fault = null;
      runs = rows = quarantined = 0;
      errors = [];
      $("bevents").replaceChildren();
      nodes.forEach((_, i) => mark(i, "waiting"));
      inspect(3);
      status("idle", "Choose a scenario above or select a stage below to inspect it.");
    }
    $("breset").onclick = reset;
    reset();
  }

  function setupHealth() {
    const steps = [
      ["Trigger", "Start the scheduled check", "The scheduler runs healthcheck.sh before the team starts work."],
      ["EC2 hosts", "4 of 4 hosts running", "Disk and memory usage are below the alert thresholds on every Ab Initio host."],
      ["Control Center", "All overnight jobs completed", "The scheduler reports no failed or overdue jobs."],
      ["Datadog", "No active alerts", "The latest reading is 2 minutes old, within the 15-minute freshness limit."],
      ["CloudWatch", "Latency within threshold", "The script reads the latency metric the team captures by screenshot today."],
      ["Teams", "Morning health check", "The team gets one message with the results of all four checks."]
    ];
    const last = steps.length - 1;
    let index = 0, stale = false, timer = null;
    const buttons = steps.map(([name], i) => {
      const b = button();
      b.innerHTML = `<span>${num(i+1)}</span>${name}<i aria-hidden="true"></i>`;
      b.onclick = () => { pause(); index = i; render(); };
      $("hsteps").append(b);
      return b;
    });
    enableArrows($("hsteps"));

    function render() {
      buttons.forEach((b, i) => {
        const warn = stale && i <= index && (i === 3 || i === last);
        const passed = i < index || (i === index && i === last);
        const state = warn ? "warning" : passed ? "passed" : "pending";
        b.dataset.state = state;
        b.setAttribute("aria-label", `${steps[i][0]}, ${state}`);
        b.setAttribute("aria-pressed", i === index);
        b.lastElementChild.textContent = warn ? "!" : passed ? "✓" : i === index ? "→" : "";
      });
      $("hback").setAttribute("aria-disabled", index === 0);
      $("hstep").setAttribute("aria-disabled", index === last);
      $("hrun").textContent = timer ? "Pause" : index === last ? "Replay" : "Run trace";
      $("hstale").setAttribute("aria-pressed", stale);
      $("hart").setAttribute("aria-live", timer ? "off" : "polite"); // during a trace, announce only the result
      const [system, title, detail] = steps[index];
      const warning = stale && index === 3;
      let body = `<h4>${warning ? "Reading is 47 minutes old" : title}</h4>
        <p>${warning ? "The reading exceeds the 15-minute limit. A silent monitor can no longer confirm service health." : detail}</p>`;
      if (index === last) {
        const text = stale ? "Datadog last reported 47 minutes ago. Check the monitor before relying on its alerts. EC2, Control Center and CloudWatch passed."
                           : "EC2 4/4 · Control Center OK · Datadog OK · CloudWatch OK";
        body += `<div class="msg"><strong class="lab ${stale ? "tagw" : "tagg"}">${stale ? "Needs a look" : "All green"}</strong>${text}</div>`;
      }
      $("hart").innerHTML = `<span class="lab">Step ${num(index+1)} / ${num(steps.length)} · ${system}</span>${body}`;
    }
    function pause() {
      clearInterval(timer);
      timer = null;
    }
    function step() {
      if (++index === last) {
        pause();
        stale ? sfx.warn() : sfx.ok();
      } else sfx.tick(index);
      render();
    }
    $("hrun").onclick = () => {
      if (timer) pause();
      else {
        if (index === last) index = 0;
        timer = setInterval(step, 1300);
      }
      render();
    };
    $("hback").onclick = () => { if (index > 0) { pause(); index--; render(); } };
    $("hstep").onclick = () => { if (index < last) { pause(); step(); } };
    $("hreset").onclick = () => { pause(); index = 0; stale = false; render(); };
    $("hstale").onclick = () => { stale = !stale; render(); };
    render();
  }

  function setupShell() {
    const log = [
      "01:14:22 INFO  job started", "02:40:11 ERROR count mismatch",
      "01:15:03 ERROR missing file", "02:58:47 ERROR count mismatch", "03:05:10 INFO  job done"
    ].map(line => "2026-12-10 " + line);
    const files = [
      ["sales_1201.dat",340,9], ["sales_1208.dat",330,2],
      ["cust_1130.dat",40,10], ["ref.csv",2,30], ["sales_1125.dat",310,15]
    ];
    const showFiles = rows => rows.map(([name,size,days]) => `${name.padEnd(16)} ${size}M  ${days} days`);
    const dat = files.filter(([name]) => name.endsWith(".dat"));
    const old = dat.filter(([, ,days]) => days >= 8);
    const big = old.filter(([,size]) => size > 100);
    const errors = log.filter(line => line.includes("ERROR"));
    const hours = errors.map(line => line.split(" ")[1].slice(0,2));
    const sales = ["id,amount", "A12,38", "A01,20", "A12,38", "B11,90", "A12,38", "A01,20"];
    const ids = sales.slice(1).map(row => row.split(",")[0]);
    const count = (items, min) => [...new Set(items)]
      .map(item => [item, items.filter(i => i === item).length])
      .filter(([,n]) => n >= min)
      .map(([item,n]) => `${String(n).padStart(7)} ${item}`);
    const byCount = rows => [...rows].sort((a,b) => parseInt(b,10) - parseInt(a,10));
    const byHour = count([...hours].sort(), 1);
    const duplicates = count([...ids].sort(), 2);

    // Each tuple holds the displayed command, explanation and resulting sample.
    const examples = [
      {input:log, separator:" | ", steps:[
        ["grep ERROR app.log", "Keep lines containing ERROR in this single-day log.", errors],
        ["awk '{print substr($2,1,2)}'", "Read the hour from the time in the second field.", hours],
        ["sort", "Group matching hours so uniq can count adjacent lines.", [...hours].sort()],
        ["uniq -c", "Count how many error lines occurred in each hour.", byHour],
        ["sort -rn", "Rank the busiest hours first by sorting the counts numerically in reverse.", byCount(byHour)]
      ]},
      {input:showFiles(files), separator:" ", steps:[
        ["find /data/landing", "Walk the landing directory. The sample shows each file’s size and age.", showFiles(files)],
        ["-type f -name '*.dat'", "Keep regular files with a .dat extension.", showFiles(dat)],
        ["-mtime +7", "Keep files last modified at least eight full 24-hour periods ago.", showFiles(old)],
        ["-size +100M", "Keep files larger than 100 MiB using GNU find.", showFiles(big)],
        ["-exec ls -lh {} +", "Pass matching paths to ls in batches for a human-readable listing.", big.map(([name,size,age]) => {
          const date = age > 9 ? `Nov ${40-age}` : `Dec  ${10-age}`;
          return `-rw-r--r-- 1 etl etl ${size}M ${date} 08:00 /data/landing/${name}`;
        })]
      ]},
      {input:sales, separator:" | ", steps:[
        ["tail -n +2 sales.csv", "Skip the header row in this simple, unquoted sample.", sales.slice(1)],
        ["cut -d, -f1", "Read the first field of each row as the transaction ID.", ids],
        ["sort", "Bring repeated IDs together.", [...ids].sort()],
        ["uniq -cd", "Count adjacent matches and discard IDs seen only once.", duplicates],
        ["sort -rn", "Show the IDs with the most occurrences first.", byCount(duplicates)]
      ]}
    ];
    const cmd = $("cmd");
    let example;
    function select(i) {
      const [,description,output] = example.steps[i];
      const input = i ? example.steps[i-1][2] : example.input;
      cmd.querySelectorAll("button").forEach((b,j) => b.setAttribute("aria-pressed", i === j));
      $("tin").textContent = input.join("\n");
      $("tout").textContent = output.join("\n");
      $("incount").textContent = `(${input.length})`;
      $("outcount").textContent = `(${output.length})`;
      $("tdoes").textContent = description;
    }
    function showExample() {
      example = examples[$("cmdsel").value];
      $("cmdstatus").textContent = "";
      cmd.replaceChildren();
      example.steps.forEach(([part], i) => {
        if (i && example.separator.trim()) {
          const pipe = document.createElement("span");
          pipe.setAttribute("aria-hidden", "true");
          pipe.textContent = "|";
          cmd.append(pipe);
        }
        const b = button();
        b.textContent = part;
        b.onclick = () => { select(i); sfx.stage(i); };
        cmd.append(b);
      });
      select(0);
    }
    $("cmdcopy").onclick = async () => {
      const current = example;
      const text = current.steps.map(([part]) => part).join(current.separator);
      try {
        await navigator.clipboard.writeText(text);
        if (current === example) $("cmdstatus").textContent = "Command copied";
      } catch {
        if (current === example) $("cmdstatus").textContent = `Select and copy this command manually — ${text}`;
      }
    };
    enableArrows(cmd);
    $("cmdsel").onchange = showExample;
    showExample();
  }

  setupBatch();
  setupHealth();
  setupShell();
}

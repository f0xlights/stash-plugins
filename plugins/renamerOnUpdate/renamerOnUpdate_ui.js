(function () {
  "use strict";

  const PLUGIN_ID = "renamerOnUpdate";
  const ROUTE_PATH = "/plugin/renamerOnUpdate";

  const TEMPLATE_VARIABLES = [
    { token: "$year$", label: "Year", example: "2024", desc: "Scene release year (4 digits)" },
    { token: "$date$", label: "Date", example: "2024-05-20", desc: "Full date YYYY-MM-DD" },
    { token: "$date_format$", label: "Formatted Date", example: "2024-05-20", desc: "Date formatted using date_format" },
    { token: "$femaleperformers$", label: "Female Performers", example: "Eva Lovia", desc: "Only FEMALE performers" },
    { token: "$maleperformers$", label: "Male Performers", example: "Johnny Sins", desc: "Only MALE performers" },
    { token: "$performer$", label: "Performers (All)", example: "Eva Lovia Johnny Sins", desc: "All performers (respects limit & filters)" },
    { token: "$studio$", label: "Studio", example: "Brazzers", desc: "Scene studio name" },
    { token: "$parent_studio$", label: "Parent Studio", example: "MindGeek", desc: "Parent studio name" },
    { token: "$studio_family$", label: "Studio Family", example: "MindGeek", desc: "Parent studio if present, otherwise studio" },
    { token: "$title$", label: "Title", example: "Her Fantasy Ball", desc: "Scene title" },
    { token: "$studio_code$", label: "Studio Code", example: "BZ-1234", desc: "Studio scene code" },
    { token: "$height$", label: "Height", example: "1080p", desc: "Video height (720p, 1080p, 4k...)" },
    { token: "$resolution$", label: "Resolution", example: "HD", desc: "SD / HD / UHD / VERTICAL" },
    { token: "$video_codec$", label: "Video Codec", example: "H264", desc: "Uppercase video codec" },
    { token: "$audio_codec$", label: "Audio Codec", example: "AAC", desc: "Uppercase audio codec" },
    { token: "$duration$", label: "Duration", example: "1845", desc: "Duration in seconds or duration_format" },
    { token: "$bitrate$", label: "Bitrate", example: "8.5", desc: "Bitrate in Mbps" },
    { token: "$rating$", label: "Rating", example: "80", desc: "Scene rating (with rating_format)" },
    { token: "$tags$", label: "Tags", example: "Blowjob Facial", desc: "Scene tags joined by tags_splitchar" },
    { token: "$movie_title$", label: "Movie Title", example: "Big Buck", desc: "Linked movie/group name" },
    { token: "$movie_year$", label: "Movie Year", example: "2024", desc: "Linked movie/group year" },
    { token: "$movie_scene$", label: "Movie Scene", example: "scene 1", desc: "Scene index in movie" },
    { token: "$oshash$", label: "OSHash", example: "8e245d9679d31e12", desc: "File OpenSubtitles hash" },
    { token: "$checksum$", label: "Checksum", example: "a1b2c3d4", desc: "File MD5 checksum" },
    { token: "$stashid_scene$", label: "Scene StashID", example: "uuid", desc: "First StashID of the scene" },
    { token: "$stashid_performer$", label: "Performer StashID", example: "uuid", desc: "StashIDs of performers" },
  ];

  const PRESET_EXAMPLES = [
    {
      name: "Year + Female Performers + Studio + Title",
      template: "$year$ $femaleperformers$ - $studio$ - $title$",
    },
    {
      name: "[Studio] Optional Date + Female Performers + Title",
      template: "[$studio$] {$date$ - }$femaleperformers$ - $title$",
    },
    {
      name: "Date + Performer + Title [Studio]",
      template: "$date$ $performer$ - $title$ [$studio$]",
    },
    {
      name: "Year + Title + Quality",
      template: "$year$ $title$ [$height$]",
    },
    {
      name: "Studio Family + Year + Female Performers + Title",
      template: "$studio_family$ - $year$ - $femaleperformers$ - $title$",
    },
  ];

  const DEFAULT_SETTINGS = {
    enable_hook: true,
    dry_run: false,
    use_default_template: false,
    default_template: "$year$ $femaleperformers$ - $studio$ - $title$",
    studio_templates: "{}",
    tag_templates: "{}",
    only_organized: false,
    require_fields: true,
    filename_splitchar: " ",
    performer_splitchar: " ",
    performer_limit: 3,
    performer_limit_keep: false,
    performer_sort: "id",
    squeeze_studio_names: false,
    lowercase_Filename: false,
    titlecase_Filename: false,
    prevent_title_performer: false,
    prepositions_removal: false,
    date_format: "%Y-%m-%d",
    duration_format: "",
    rating_format: "{}",
    tags_splitchar: " ",
    log_file: "",
  };

  async function callGraphQL(query, variables = {}) {
    const response = await fetch("/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    const result = await response.json();
    if (result.errors && result.errors.length > 0) {
      throw new Error(result.errors[0].message);
    }
    return result.data;
  }

  function safeParseJsonObject(raw) {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return raw;
    }
    if (typeof raw === "string" && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch (_e) {
        return {};
      }
    }
    return {};
  }

  function buildScenePreviewData(scene, settings) {
    if (!scene) {
      return {
        year: "2024",
        date: "2024-05-20",
        date_format: "2024-05-20",
        femaleperformers: "Eva Lovia",
        maleperformers: "Johnny Sins",
        performer: "Eva Lovia",
        studio: "Brazzers",
        parent_studio: "MindGeek",
        studio_family: "MindGeek",
        title: "Her Fantasy Ball",
        studio_code: "BZ-1234",
        height: "1080p",
        resolution: "HD",
        video_codec: "H264",
        audio_codec: "AAC",
        duration: "1845",
        bitrate: "8.5",
        rating: (settings.rating_format || "{}").replace("{}", "80"),
        tags: "Blowjob Facial",
        movie_title: "Big Buck",
        movie_year: "2024",
        movie_scene: "scene 1",
        oshash: "8e245d9679d31e12",
        checksum: "a1b2c3d4",
        stashid_scene: "scene-uuid",
        stashid_performer: "perf-uuid",
      };
    }

    const perfSep = settings.performer_splitchar ?? " ";
    const limit = Number.isFinite(Number(settings.performer_limit))
      ? Number(settings.performer_limit)
      : 3;
    const allPerfs = (scene.performers || []).map((p) => p.name);
    const femalePerfs = (scene.performers || [])
      .filter((p) => p.gender === "FEMALE")
      .map((p) => p.name);
    const malePerfs = (scene.performers || [])
      .filter((p) => p.gender === "MALE")
      .map((p) => p.name);

    const applyLimit = (arr) => {
      if (arr.length > limit) {
        return settings.performer_limit_keep ? arr.slice(0, limit) : [];
      }
      return arr;
    };

    const rawStudio = scene.studio ? scene.studio.name : "";
    const rawParent =
      scene.studio && scene.studio.parent_studio
        ? scene.studio.parent_studio.name
        : "";
    const studio = settings.squeeze_studio_names
      ? rawStudio.replace(/\s+/g, "")
      : rawStudio;
    const parentStudio = settings.squeeze_studio_names
      ? rawParent.replace(/\s+/g, "")
      : rawParent;

    const file = (scene.files && scene.files[0]) || {};
    const heightVal = file.height || 0;
    let heightStr = heightVal ? `${heightVal}p` : "";
    let resolution = heightVal >= 720 ? "HD" : heightVal ? "SD" : "";
    if (heightVal >= 2160) {
      heightStr = "4k";
      resolution = "UHD";
    }
    if (heightVal && file.width && heightVal > file.width) {
      resolution = "VERTICAL";
    }

    const dateStr = scene.date || "";
    const yearStr = dateStr ? dateStr.slice(0, 4) : "";

    return {
      year: yearStr,
      date: dateStr,
      date_format: dateStr,
      femaleperformers: applyLimit(femalePerfs).join(perfSep),
      maleperformers: applyLimit(malePerfs).join(perfSep),
      performer: applyLimit(allPerfs).join(perfSep),
      studio: studio,
      parent_studio: parentStudio,
      studio_family: parentStudio || studio,
      title: scene.title || "",
      studio_code: scene.code || "",
      height: heightStr,
      resolution: resolution,
      video_codec: (file.video_codec || "").toUpperCase(),
      audio_codec: (file.audio_codec || "").toUpperCase(),
      duration: file.duration ? String(Math.round(file.duration)) : "",
      bitrate: file.bit_rate
        ? String(Math.round((file.bit_rate / 1000000) * 100) / 100)
        : "",
      rating: scene.rating100
        ? (settings.rating_format || "{}").replace("{}", String(scene.rating100))
        : "",
      tags: (scene.tags || [])
        .map((t) => t.name)
        .join(settings.tags_splitchar ?? " "),
      movie_title: "",
      movie_year: "",
      movie_scene: "",
      oshash: "",
      checksum: "",
      stashid_scene: "",
      stashid_performer: "",
    };
  }

  function renderTemplatePreview(template, data, settings) {
    if (!template || !template.trim()) return "";
    let out = String(template);

    const matches = out.match(/\$\w+\$?/g) || [];
    matches.sort((a, b) => b.length - a.length);

    let titleValue = "";
    for (const token of matches) {
      const key = token.replace(/^\$|\$$/g, "").replace(/_+$/, "");
      const val = data[key] || "";
      if (key === "title") {
        titleValue = val.trim();
        continue;
      }
      out = out.split(token).join(val);
    }

    if (!titleValue) {
      out = out.split("$title$").join("").split("$title").join("");
    }

    out = out.replace(/\(\W*\)|\[\W*\]|\{[^a-zA-Z0-9]*\}/g, "");
    out = out.replace(/[{}]/g, "");
    for (let i = 0; i < 5; i++) {
      out = out.replace(/(\W+)\1+/g, "$1");
    }
    out = out.replace(/^[ \-_.]|[ \-_.]+$/g, "").trim();

    if (titleValue) {
      out = out.split("$title$").join(titleValue).split("$title").join(titleValue);
    }

    const splitChar = settings.filename_splitchar ?? " ";
    out = out.replace(/ /g, splitChar);
    if (settings.lowercase_Filename) {
      out = out.toLowerCase();
    }
    return `${out}.mp4`;
  }

  function injectStyles() {
    if (document.getElementById("rou-ui-styles")) return;
    const style = document.createElement("style");
    style.id = "rou-ui-styles";
    style.textContent = `
      .rou-container { max-width: 1180px; margin: 24px auto; padding: 0 16px 48px; }
      .rou-card { background: var(--card-bg, #24303c); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 20px; margin-bottom: 20px; }
      .rou-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
      .rou-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 12px; }
      .rou-tab-btn { background: rgba(255,255,255,0.06); color: #d8dee9; border: 1px solid rgba(255,255,255,0.12); border-radius: 6px; padding: 8px 14px; cursor: pointer; font-weight: 500; }
      .rou-tab-btn.active { background: #394b59; color: #fff; border-color: #4c9aff; }
      .rou-chip-grid { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
      .rou-chip { background: rgba(76, 154, 255, 0.14); border: 1px solid rgba(76, 154, 255, 0.4); color: #8ec5ff; border-radius: 4px; padding: 4px 8px; font-size: 12px; font-family: monospace; cursor: pointer; transition: background 0.15s; }
      .rou-chip:hover { background: rgba(76, 154, 255, 0.28); color: #fff; }
      .rou-preview-box { background: rgba(0,0,0,0.28); border: 1px dashed rgba(255,255,255,0.22); border-radius: 6px; padding: 12px 14px; font-family: monospace; font-size: 14px; color: #a3e635; word-break: break-all; }
      .rou-table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      .rou-table th, .rou-table td { text-align: left; padding: 10px 12px; border-bottom: 1px solid rgba(255,255,255,0.08); vertical-align: middle; }
      .rou-table th { color: #94a3b8; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }
      .rou-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
      .rou-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
      .rou-field label { font-weight: 600; font-size: 13px; color: #cbd5e1; }
      .rou-input, .rou-select { background-color: #1a242e; color: #f8fafc; border: 1px solid rgba(255,255,255,0.18); border-radius: 5px; padding: 8px 10px; font-size: 14px; width: 100%; }
      .rou-select option { background-color: #1a242e; color: #f8fafc; }
      .rou-input:focus, .rou-select:focus { outline: none; border-color: #4c9aff; }
      .rou-btn { border: none; border-radius: 5px; padding: 8px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
      .rou-btn-primary { background: #2563eb; color: #fff; }
      .rou-btn-primary:hover { background: #1d4ed8; }
      .rou-btn-success { background: #16a34a; color: #fff; }
      .rou-btn-success:hover { background: #15803d; }
      .rou-btn-secondary { background: rgba(255,255,255,0.1); color: #e2e8f0; }
      .rou-btn-danger { background: #dc2626; color: #fff; }
      .rou-muted { color: #94a3b8; font-size: 12px; }
      .rou-alert { padding: 10px 14px; border-radius: 6px; margin-bottom: 16px; font-size: 14px; }
      .rou-alert-ok { background: rgba(22, 163, 74, 0.2); border: 1px solid #16a34a; color: #86efac; }
      .rou-alert-err { background: rgba(220, 38, 38, 0.2); border: 1px solid #dc2626; color: #fca5a5; }
    `;
    document.head.appendChild(style);
  }

  function registerUI() {
    const PluginApi = window.PluginApi;
    if (!PluginApi || !PluginApi.React) {
      return;
    }

    const React = PluginApi.React;
    const { useState, useEffect, useRef } = React;
    const e = React.createElement;

    const RenamerConfigPage = () => {
      const [loading, setLoading] = useState(true);
      const [saving, setSaving] = useState(false);
      const [statusMsg, setStatusMsg] = useState(null);
      const [activeTab, setActiveTab] = useState("studios");

      const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
      const [studioTemplates, setStudioTemplates] = useState({});
      const [tagTemplates, setTagTemplates] = useState({});

      const [studios, setStudios] = useState([]);
      const [studioFilter, setStudioFilter] = useState("");
      const [selectedStudio, setSelectedStudio] = useState("");
      const [studioTemplateInput, setStudioTemplateInput] = useState(
        "$year$ $femaleperformers$ - $studio$ - $title$"
      );

      const [tagNameInput, setTagNameInput] = useState("");
      const [tagTemplateInput, setTagTemplateInput] = useState(
        "$year$ $femaleperformers$ - $studio$ - $title$"
      );

      const [sampleScenes, setSampleScenes] = useState([]);
      const [selectedSceneId, setSelectedSceneId] = useState("");

      const studioInputRef = useRef(null);
      const tagInputRef = useRef(null);
      const defaultInputRef = useRef(null);

      useEffect(() => {
        injectStyles();
        loadInitialData();
      }, []);

      async function loadInitialData() {
        setLoading(true);
        try {
          const data = await callGraphQL(`
            query LoadRenamerConfig {
              configuration {
                plugins
              }
              allStudios {
                id
                name
                parent_studio {
                  id
                  name
                }
              }
              findScenes(filter: { per_page: 20, sort: "updated_at", direction: DESC }) {
                scenes {
                  id
                  title
                  date
                  code
                  rating100
                  studio {
                    id
                    name
                    parent_studio { id name }
                  }
                  performers {
                    id
                    name
                    gender
                  }
                  tags {
                    id
                    name
                  }
                  files {
                    path
                    height
                    width
                    video_codec
                    audio_codec
                    duration
                    bit_rate
                  }
                }
              }
            }
          `);

          const saved =
            (data.configuration &&
              data.configuration.plugins &&
              data.configuration.plugins[PLUGIN_ID]) ||
            {};

          const merged = { ...DEFAULT_SETTINGS, ...saved };
          setSettings(merged);
          setStudioTemplates(safeParseJsonObject(merged.studio_templates));
          setTagTemplates(safeParseJsonObject(merged.tag_templates));

          const studioList = (data.allStudios || [])
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name));
          setStudios(studioList);
          if (studioList.length > 0 && !selectedStudio) {
            setSelectedStudio(studioList[0].name);
          }

          setSampleScenes((data.findScenes && data.findScenes.scenes) || []);
        } catch (err) {
          setStatusMsg({ type: "err", text: `Failed to load configuration: ${err.message}` });
        } finally {
          setLoading(false);
        }
      }

      async function saveAllSettings(nextStudioTemplates, nextTagTemplates, nextSettings) {
        const sTemplates = nextStudioTemplates || studioTemplates;
        const tTemplates = nextTagTemplates || tagTemplates;
        const cfg = nextSettings || settings;

        setSaving(true);
        setStatusMsg(null);
        try {
          const payload = {
            ...cfg,
            performer_limit: Number(cfg.performer_limit) || 3,
            studio_templates: JSON.stringify(sTemplates),
            tag_templates: JSON.stringify(tTemplates),
          };
          await callGraphQL(
            `mutation ConfigurePlugin($plugin_id: ID!, $input: Map!) {
              configurePlugin(plugin_id: $plugin_id, input: $input)
            }`,
            { plugin_id: PLUGIN_ID, input: payload }
          );
          setSettings(payload);
          setStatusMsg({
            type: "ok",
            text: "Configuration saved in Stash! Changes are active immediately.",
          });
        } catch (err) {
          setStatusMsg({ type: "err", text: `Failed to save: ${err.message}` });
        } finally {
          setSaving(false);
        }
      }

      function insertTokenAtCursor(token, currentValue, setter, refObj) {
        const el = refObj && refObj.current;
        if (!el || typeof el.selectionStart !== "number") {
          const spacer = currentValue && !currentValue.endsWith(" ") ? " " : "";
          setter(`${currentValue}${spacer}${token}`);
          return;
        }
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const updated =
          currentValue.slice(0, start) + token + currentValue.slice(end);
        setter(updated);
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(start + token.length, start + token.length);
        }, 0);
      }

      function handleAddOrUpdateStudioTemplate() {
        const name = selectedStudio.trim();
        const tpl = studioTemplateInput.trim();
        if (!name || !tpl) {
          setStatusMsg({
            type: "err",
            text: "Please select or enter a Studio and a valid Template.",
          });
          return;
        }
        const updated = { ...studioTemplates, [name]: tpl };
        setStudioTemplates(updated);
        saveAllSettings(updated, tagTemplates, settings);
      }

      function handleDeleteStudioTemplate(studioName) {
        const updated = { ...studioTemplates };
        delete updated[studioName];
        setStudioTemplates(updated);
        saveAllSettings(updated, tagTemplates, settings);
      }

      function handleAddOrUpdateTagTemplate() {
        const name = tagNameInput.trim();
        const tpl = tagTemplateInput.trim();
        if (!name || !tpl) {
          setStatusMsg({
            type: "err",
            text: "Please enter a Tag name and a valid Template.",
          });
          return;
        }
        const updated = { ...tagTemplates, [name]: tpl };
        setTagTemplates(updated);
        saveAllSettings(studioTemplates, updated, settings);
      }

      function handleDeleteTagTemplate(tagName) {
        const updated = { ...tagTemplates };
        delete updated[tagName];
        setTagTemplates(updated);
        saveAllSettings(studioTemplates, updated, settings);
      }

      const filteredStudios = studios.filter((s) =>
        s.name.toLowerCase().includes(studioFilter.toLowerCase())
      );

      const activePreviewScene =
        sampleScenes.find((sc) => sc.id === selectedSceneId) || null;
      const previewData = buildScenePreviewData(activePreviewScene, settings);

      const currentTemplateForPreview =
        activeTab === "studios"
          ? studioTemplateInput
          : activeTab === "tags"
          ? tagTemplateInput
          : settings.default_template;

      const previewOutput = renderTemplatePreview(
        currentTemplateForPreview,
        previewData,
        settings
      );

      const renderVariablePalette = (currentVal, setter, refObj) =>
        e(
          "div",
          { className: "rou-card" },
          e("h5", { style: { marginTop: 0 } }, "Available Variables (click to insert)"),
          e(
            "p",
            { className: "rou-muted" },
            "Supports both $variable$ and $variable syntax. Wrap optional groups in { ... } (e.g. {[$studio$] }{$year$ - }$title$) to remove separators when a field is empty."
          ),
          e(
            "div",
            { className: "rou-chip-grid" },
            TEMPLATE_VARIABLES.map((v) =>
              e(
                "button",
                {
                  key: v.token,
                  type: "button",
                  className: "rou-chip",
                  title: `${v.label}: ${v.desc} (e.g. ${v.example})`,
                  onClick: () => insertTokenAtCursor(v.token, currentVal, setter, refObj),
                },
                `${v.token} (${v.example})`
              )
            ),
            e(
              "button",
              {
                type: "button",
                className: "rou-chip",
                title: "Optional group: removes content if the inner variable is empty",
                onClick: () => insertTokenAtCursor("{$date$ - }", currentVal, setter, refObj),
              },
              "{$date$ - } (optional)"
            )
          )
        );

      const renderPreviewCard = (setter) =>
        e(
          "div",
          { className: "rou-card" },
          e("h5", { style: { marginTop: 0 } }, "Filename Live Preview & Quick Examples"),
          e(
            "div",
            { className: "rou-field" },
            e("label", null, "Test against a scene from Stash (optional):"),
            e(
              "select",
              {
                className: "rou-select",
                value: selectedSceneId,
                onChange: (ev) => setSelectedSceneId(ev.target.value),
              },
              e("option", { value: "" }, "-- Sample Data (Eva Lovia / Brazzers / 2024) --"),
              sampleScenes.map((sc) =>
                e(
                  "option",
                  { key: sc.id, value: sc.id },
                  `[${sc.id}] ${sc.studio ? sc.studio.name : "No Studio"} - ${sc.title || "(Untitled)"}`
                )
              )
            )
          ),
          e("div", { className: "rou-preview-box" }, previewOutput || "(empty template)"),
          e(
            "div",
            { style: { marginTop: "14px" } },
            e("div", { className: "rou-muted", style: { marginBottom: "6px" } }, "Quick presets (click to apply):"),
            e(
              "div",
              { className: "rou-chip-grid" },
              PRESET_EXAMPLES.map((p) =>
                e(
                  "button",
                  {
                    key: p.template,
                    type: "button",
                    className: "rou-chip",
                    onClick: () => setter(p.template),
                  },
                  `${p.name}: ${p.template}`
                )
              )
            )
          )
        );

      if (loading) {
        return e("div", { className: "rou-container" }, e("p", null, "Loading renamerOnUpdate configuration..."));
      }

      return e(
        "div",
        { className: "rou-container" },
        e(
          "div",
          { className: "rou-header" },
          e(
            "div",
            null,
            e("h2", { style: { margin: 0 } }, "renamerOnUpdate — Template Configuration"),
            e(
              "div",
              { className: "rou-muted" },
              "Create custom filename templates by Studio, Tag, or Default directly from StashApp."
            )
          ),
          e(
            "button",
            {
              type: "button",
              className: "rou-btn rou-btn-success",
              disabled: saving,
              onClick: () => saveAllSettings(),
            },
            saving ? "Saving..." : "Save All"
          )
        ),

        statusMsg &&
          e(
            "div",
            { className: `rou-alert ${statusMsg.type === "ok" ? "rou-alert-ok" : "rou-alert-err"}` },
            statusMsg.text
          ),

        e(
          "div",
          { className: "rou-tabs" },
          e(
            "button",
            {
              type: "button",
              className: `rou-tab-btn ${activeTab === "studios" ? "active" : ""}`,
              onClick: () => setActiveTab("studios"),
            },
            `Studio Templates (${Object.keys(studioTemplates).length})`
          ),
          e(
            "button",
            {
              type: "button",
              className: `rou-tab-btn ${activeTab === "tags" ? "active" : ""}`,
              onClick: () => setActiveTab("tags"),
            },
            `Tag Templates (${Object.keys(tagTemplates).length})`
          ),
          e(
            "button",
            {
              type: "button",
              className: `rou-tab-btn ${activeTab === "default" ? "active" : ""}`,
              onClick: () => setActiveTab("default"),
            },
            "Default Template"
          ),
          e(
            "button",
            {
              type: "button",
              className: `rou-tab-btn ${activeTab === "settings" ? "active" : ""}`,
              onClick: () => setActiveTab("settings"),
            },
            "General Settings"
          )
        ),

        activeTab === "studios" &&
          e(
            React.Fragment,
            null,
            e(
              "div",
              { className: "rou-card" },
              e("h4", { style: { marginTop: 0 } }, "Add / Edit Studio Template"),
              e(
                "div",
                { className: "rou-grid-2" },
                e(
                  "div",
                  { className: "rou-field" },
                  e("label", null, "Search Stash Studio"),
                  e("input", {
                    type: "text",
                    className: "rou-input",
                    placeholder: "Filter studio by name...",
                    value: studioFilter,
                    onChange: (ev) => setStudioFilter(ev.target.value),
                  })
                ),
                e(
                  "div",
                  { className: "rou-field" },
                  e("label", null, "Select Studio"),
                  e(
                    "select",
                    {
                      className: "rou-select",
                      value: selectedStudio,
                      onChange: (ev) => {
                        const val = ev.target.value;
                        setSelectedStudio(val);
                        if (studioTemplates[val]) {
                          setStudioTemplateInput(studioTemplates[val]);
                        }
                      },
                    },
                    filteredStudios.map((s) =>
                      e(
                        "option",
                        { key: s.id, value: s.name },
                        s.parent_studio ? `${s.name} (← ${s.parent_studio.name})` : s.name
                      )
                    )
                  )
                )
              ),
              e(
                "div",
                { className: "rou-field" },
                e("label", null, "Studio Name (or type manually)"),
                e("input", {
                  type: "text",
                  className: "rou-input",
                  value: selectedStudio,
                  onChange: (ev) => setSelectedStudio(ev.target.value),
                  placeholder: "e.g. Brazzers",
                })
              ),
              e(
                "div",
                { className: "rou-field" },
                e("label", null, "Filename Template"),
                e("input", {
                  ref: studioInputRef,
                  type: "text",
                  className: "rou-input",
                  value: studioTemplateInput,
                  onChange: (ev) => setStudioTemplateInput(ev.target.value),
                  placeholder: "$year$ $femaleperformers$ - $studio$ - $title$",
                })
              ),
              e(
                "button",
                {
                  type: "button",
                  className: "rou-btn rou-btn-primary",
                  onClick: handleAddOrUpdateStudioTemplate,
                },
                "Add / Update Studio Template"
              )
            ),
            renderVariablePalette(studioTemplateInput, setStudioTemplateInput, studioInputRef),
            renderPreviewCard(setStudioTemplateInput),
            e(
              "div",
              { className: "rou-card" },
              e("h4", { style: { marginTop: 0 } }, "Configured Studio Templates"),
              Object.keys(studioTemplates).length === 0
                ? e("p", { className: "rou-muted" }, "No studio templates configured yet.")
                : e(
                    "table",
                    { className: "rou-table" },
                    e(
                      "thead",
                      null,
                      e(
                        "tr",
                        null,
                        e("th", null, "Studio"),
                        e("th", null, "Template"),
                        e("th", { style: { width: "160px" } }, "Actions")
                      )
                    ),
                    e(
                      "tbody",
                      null,
                      Object.entries(studioTemplates).map(([stName, tpl]) =>
                        e(
                          "tr",
                          { key: stName },
                          e("td", null, e("strong", null, stName)),
                          e("td", null, e("code", null, tpl)),
                          e(
                            "td",
                            null,
                            e(
                              "button",
                              {
                                type: "button",
                                className: "rou-btn rou-btn-secondary",
                                style: { marginRight: "6px" },
                                onClick: () => {
                                  setSelectedStudio(stName);
                                  setStudioTemplateInput(tpl);
                                },
                              },
                              "Edit"
                            ),
                            e(
                              "button",
                              {
                                type: "button",
                                className: "rou-btn rou-btn-danger",
                                onClick: () => handleDeleteStudioTemplate(stName),
                              },
                              "Delete"
                            )
                          )
                        )
                      )
                    )
                  )
            )
          ),

        activeTab === "tags" &&
          e(
            React.Fragment,
            null,
            e(
              "div",
              { className: "rou-card" },
              e("h4", { style: { marginTop: 0 } }, "Tag Templates (Higher priority than Studio)"),
              e(
                "div",
                { className: "rou-grid-2" },
                e(
                  "div",
                  { className: "rou-field" },
                  e("label", null, "Stash Tag Name"),
                  e("input", {
                    type: "text",
                    className: "rou-input",
                    value: tagNameInput,
                    onChange: (ev) => setTagNameInput(ev.target.value),
                    placeholder: "e.g. JAV or !1. Western",
                  })
                ),
                e(
                  "div",
                  { className: "rou-field" },
                  e("label", null, "Filename Template"),
                  e("input", {
                    ref: tagInputRef,
                    type: "text",
                    className: "rou-input",
                    value: tagTemplateInput,
                    onChange: (ev) => setTagTemplateInput(ev.target.value),
                  })
                )
              ),
              e(
                "button",
                {
                  type: "button",
                  className: "rou-btn rou-btn-primary",
                  onClick: handleAddOrUpdateTagTemplate,
                },
                "Add / Update Tag Template"
              )
            ),
            renderVariablePalette(tagTemplateInput, setTagTemplateInput, tagInputRef),
            renderPreviewCard(setTagTemplateInput),
            e(
              "div",
              { className: "rou-card" },
              e("h4", { style: { marginTop: 0 } }, "Configured Tag Templates"),
              Object.keys(tagTemplates).length === 0
                ? e("p", { className: "rou-muted" }, "No tag templates configured yet.")
                : e(
                    "table",
                    { className: "rou-table" },
                    e(
                      "thead",
                      null,
                      e(
                        "tr",
                        null,
                        e("th", null, "Tag"),
                        e("th", null, "Template"),
                        e("th", { style: { width: "160px" } }, "Actions")
                      )
                    ),
                    e(
                      "tbody",
                      null,
                      Object.entries(tagTemplates).map(([tName, tpl]) =>
                        e(
                          "tr",
                          { key: tName },
                          e("td", null, e("strong", null, tName)),
                          e("td", null, e("code", null, tpl)),
                          e(
                            "td",
                            null,
                            e(
                              "button",
                              {
                                type: "button",
                                className: "rou-btn rou-btn-secondary",
                                style: { marginRight: "6px" },
                                onClick: () => {
                                  setTagNameInput(tName);
                                  setTagTemplateInput(tpl);
                                },
                              },
                              "Edit"
                            ),
                            e(
                              "button",
                              {
                                type: "button",
                                className: "rou-btn rou-btn-danger",
                                onClick: () => handleDeleteTagTemplate(tName),
                              },
                              "Delete"
                            )
                          )
                        )
                      )
                    )
                  )
            )
          ),

        activeTab === "default" &&
          e(
            React.Fragment,
            null,
            e(
              "div",
              { className: "rou-card" },
              e("h4", { style: { marginTop: 0 } }, "Default Template (used when no Tag or Studio matches)"),
              e(
                "div",
                { className: "rou-field" },
                e(
                  "label",
                  null,
                  e("input", {
                    type: "checkbox",
                    checked: Boolean(settings.use_default_template),
                    onChange: (ev) =>
                      setSettings({ ...settings, use_default_template: ev.target.checked }),
                    style: { marginRight: "8px" },
                  }),
                  "Enable Default Template"
                )
              ),
              e(
                "div",
                { className: "rou-field" },
                e("label", null, "Default Template"),
                e("input", {
                  ref: defaultInputRef,
                  type: "text",
                  className: "rou-input",
                  value: settings.default_template || "",
                  onChange: (ev) =>
                    setSettings({ ...settings, default_template: ev.target.value }),
                })
              )
            ),
            renderVariablePalette(
              settings.default_template || "",
              (val) => setSettings({ ...settings, default_template: val }),
              defaultInputRef
            ),
            renderPreviewCard((val) =>
              setSettings({ ...settings, default_template: val })
            )
          ),

        activeTab === "settings" &&
          e(
            "div",
            { className: "rou-card" },
            e("h4", { style: { marginTop: 0 } }, "General & Performer Settings"),
            e(
              "div",
              { className: "rou-grid-2" },
              e(
                "div",
                { className: "rou-field" },
                e(
                  "label",
                  null,
                  e("input", {
                    type: "checkbox",
                    checked: Boolean(settings.enable_hook),
                    onChange: (ev) =>
                      setSettings({ ...settings, enable_hook: ev.target.checked }),
                    style: { marginRight: "8px" },
                  }),
                  "Enable Hook (auto-rename on scene update)"
                )
              ),
              e(
                "div",
                { className: "rou-field" },
                e(
                  "label",
                  null,
                  e("input", {
                    type: "checkbox",
                    checked: Boolean(settings.dry_run),
                    onChange: (ev) =>
                      setSettings({ ...settings, dry_run: ev.target.checked }),
                    style: { marginRight: "8px" },
                  }),
                  "Dry-Run Mode (simulate without renaming files)"
                )
              ),
              e(
                "div",
                { className: "rou-field" },
                e(
                  "label",
                  null,
                  e("input", {
                    type: "checkbox",
                    checked: Boolean(settings.only_organized),
                    onChange: (ev) =>
                      setSettings({ ...settings, only_organized: ev.target.checked }),
                    style: { marginRight: "8px" },
                  }),
                  "Only rename 'Organized' scenes"
                )
              ),
              e(
                "div",
                { className: "rou-field" },
                e(
                  "label",
                  null,
                  e("input", {
                    type: "checkbox",
                    checked: Boolean(settings.require_fields),
                    onChange: (ev) =>
                      setSettings({ ...settings, require_fields: ev.target.checked }),
                    style: { marginRight: "8px" },
                  }),
                  "Skip rename when required fields outside {} are missing"
                )
              ),
              e(
                "div",
                { className: "rou-field" },
                e(
                  "label",
                  null,
                  e("input", {
                    type: "checkbox",
                    checked: Boolean(settings.squeeze_studio_names),
                    onChange: (ev) =>
                      setSettings({ ...settings, squeeze_studio_names: ev.target.checked }),
                    style: { marginRight: "8px" },
                  }),
                  "Remove spaces in studio names (e.g. RealityKings)"
                )
              ),
              e(
                "div",
                { className: "rou-field" },
                e(
                  "label",
                  null,
                  e("input", {
                    type: "checkbox",
                    checked: Boolean(settings.performer_limit_keep),
                    onChange: (ev) =>
                      setSettings({ ...settings, performer_limit_keep: ev.target.checked }),
                    style: { marginRight: "8px" },
                  }),
                  "Keep first N performers when over limit"
                )
              ),
              e(
                "div",
                { className: "rou-field" },
                e("label", null, "Filename space replacement (filename_splitchar)"),
                e("input", {
                  type: "text",
                  className: "rou-input",
                  value: settings.filename_splitchar ?? " ",
                  onChange: (ev) =>
                    setSettings({ ...settings, filename_splitchar: ev.target.value }),
                })
              ),
              e(
                "div",
                { className: "rou-field" },
                e("label", null, "Performer separator (performer_splitchar)"),
                e("input", {
                  type: "text",
                  className: "rou-input",
                  value: settings.performer_splitchar ?? " ",
                  onChange: (ev) =>
                    setSettings({ ...settings, performer_splitchar: ev.target.value }),
                })
              ),
              e(
                "div",
                { className: "rou-field" },
                e("label", null, "Max performers in filename (performer_limit)"),
                e("input", {
                  type: "number",
                  className: "rou-input",
                  value: settings.performer_limit ?? 3,
                  onChange: (ev) =>
                    setSettings({ ...settings, performer_limit: Number(ev.target.value) }),
                })
              ),
              e(
                "div",
                { className: "rou-field" },
                e("label", null, "Performer sorting (performer_sort)"),
                e(
                  "select",
                  {
                    className: "rou-select",
                    value: settings.performer_sort || "id",
                    onChange: (ev) =>
                      setSettings({ ...settings, performer_sort: ev.target.value }),
                  },
                  e("option", { value: "id" }, "id"),
                  e("option", { value: "name" }, "name"),
                  e("option", { value: "rating" }, "rating"),
                  e("option", { value: "favorite" }, "favorite"),
                  e("option", { value: "mix" }, "mix"),
                  e("option", { value: "mixid" }, "mixid")
                )
              )
            )
          )
      );
    };

    PluginApi.register.route(ROUTE_PATH, RenamerConfigPage);

    function injectSceneToolsButton() {
      if (document.getElementById("rou-scene-tools-entry")) return;
      const headings = Array.from(document.querySelectorAll("h1, h2, h3, h4, h5"));
      const sceneToolsHeading = headings.find(
        (el) => el.textContent && el.textContent.trim() === "Scene Tools"
      );
      if (!sceneToolsHeading) return;

      const parentSection = sceneToolsHeading.parentElement;
      if (!parentSection) return;

      const existingBtn = parentSection.querySelector("button, a.btn");
      if (!existingBtn) return;

      const baseEl = existingBtn.closest("a") || existingBtn;
      const referenceRow = baseEl.closest(".setting") || baseEl.parentElement;
      const targetList = referenceRow && referenceRow.parentElement;
      if (!targetList) return;

      const wrapper = document.createElement("div");
      wrapper.id = "rou-scene-tools-entry";
      wrapper.className = referenceRow.className || "setting";

      const inner = document.createElement("div");
      const linkBtn = document.createElement("a");
      linkBtn.href = ROUTE_PATH;
      linkBtn.className = existingBtn.className || "btn btn-primary";
      linkBtn.textContent = "Renamer On Update";
      linkBtn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        window.history.pushState({}, "", ROUTE_PATH);
        window.dispatchEvent(new PopStateEvent("popstate"));
      });

      inner.appendChild(linkBtn);
      wrapper.appendChild(inner);
      targetList.appendChild(wrapper);
    }

    const observer = new MutationObserver(function () {
      if (window.location.pathname.startsWith("/settings")) {
        injectSceneToolsButton();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    if (window.location.pathname.startsWith("/settings")) {
      injectSceneToolsButton();
    }
  }

  if (window.PluginApi) {
    registerUI();
  } else {
    window.addEventListener("load", registerUI);
  }
})();

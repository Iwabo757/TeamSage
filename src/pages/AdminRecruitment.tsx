import {
  useEffect,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type ProfileData = {
  id: string;
  username: string;
  nickname?: string;
  avatar_url?: string;
  role: string;
};

type RecruitmentPage = {
  id: number;
  title: string;
  content: string;
  draft_content: string | null;
  banner_url: string | null;
  discord_url: string | null;
  updated_at: string | null;
  updated_by: string | null;
};

const PAGE_ID = 1;

const MANAGER_ROLES = [
  "officer",
  "commander",
  "leader",
  "admin",
];

const DEFAULT_CONTENT = `
<h2>Join Team SAGE</h2>

<p>
Welcome to Team SAGE!
</p>

<p>
We are always looking for active and friendly members
to join our community.
</p>

<h3>What We Offer</h3>

<ul>
<li>Active PokéMMO community</li>
<li>Shiny hunting events</li>
<li>Shiny Wars</li>
<li>Weekly community events</li>
<li>Team activities</li>
<li>Friendly and helpful members</li>
</ul>

<h3>Interested in Joining?</h3>

<p>
Join our Discord and get to know the team!
</p>
`;

function canManageSite(role?: string) {
  return MANAGER_ROLES.includes(
    role || ""
  );
}

function cleanUrl(url: string) {
  const value = url.trim();

  if (!value) {
    return "";
  }

  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("mailto:")
  ) {
    return value;
  }

  return `https://${value}`;
}

export default function AdminRecruitment() {
  const navigate = useNavigate();

  const editorRef =
    useRef<HTMLDivElement | null>(null);

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  const [profile, setProfile] =
    useState<ProfileData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [uploading, setUploading] =
    useState(false);

  const [preview, setPreview] =
    useState(false);

  const [title, setTitle] =
    useState("Join Team SAGE");

  const [content, setContent] =
    useState(DEFAULT_CONTENT);

  // Keep live editor HTML outside React state so typing does not
  // re-render the contentEditable element and reset the caret.
  const contentRef = useRef<string>(DEFAULT_CONTENT);
  const selectionRangeRef = useRef<Range | null>(null);

  const [bannerUrl, setBannerUrl] =
    useState("");

  const [discordUrl, setDiscordUrl] =
    useState("");

  const [status, setStatus] =
    useState("");

  const [statusType, setStatusType] =
    useState<
      "success" | "error" | ""
    >("");

  const [linkInput, setLinkInput] =
    useState("");

  const [showLinkInput, setShowLinkInput] =
    useState(false);

  /*
   * ============================================================
   * LOAD PROFILE
   * ============================================================
   */

  useEffect(() => {
    loadProfile();

    const fontLinkId = "sage-recruitment-google-fonts";
    if (!document.getElementById(fontLinkId)) {
      const fontLink = document.createElement("link");
      fontLink.id = fontLinkId;
      fontLink.rel = "stylesheet";
      fontLink.href =
        "https://fonts.googleapis.com/css2?family=Bubblegum+Sans&family=Chewy&display=swap";
      document.head.appendChild(fontLink);
    }
  }, []);

  async function loadProfile() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const { data, error } =
      await supabase
        .from("profiles")
        .select(
          "id, username, nickname, avatar_url, role"
        )
        .eq("id", user.id)
        .single();

    if (error) {
      console.error(
        "Failed to load profile:",
        error
      );

      setProfile(null);
      setLoading(false);
      return;
    }

    setProfile(data);

    if (
      !canManageSite(data?.role)
    ) {
      setLoading(false);
      return;
    }

    await loadRecruitment();

    setLoading(false);
  }

  /*
   * ============================================================
   * LOAD RECRUITMENT
   * ============================================================
   */

  async function loadRecruitment() {
    const { data, error } =
      await supabase
        .from("recruitment_page")
        .select(
          `
          id,
          title,
          content,
          draft_content,
          banner_url,
          discord_url,
          updated_at,
          updated_by
          `
        )
        .eq("id", PAGE_ID)
        .single();

    if (error) {
      console.error(
        "Failed to load recruitment:",
        error
      );

      setStatus(
        "Unable to load the recruitment page."
      );

      setStatusType("error");

      return;
    }

    if (!data) {
      return;
    }

    const page =
      data as RecruitmentPage;

    setTitle(
      page.title ||
        "Join Team SAGE"
    );

    /*
     * Admin gets the saved draft if one exists.
     * Otherwise load the published content.
     */

    const loadedContent =
      page.draft_content ||
      page.content ||
      DEFAULT_CONTENT;

    setContent(loadedContent);
    contentRef.current = loadedContent;

    setBannerUrl(
      page.banner_url ||
        ""
    );

    setDiscordUrl(
      page.discord_url ||
        ""
    );

    /*
     * Populate editor after React renders it.
     */

    setTimeout(() => {
      if (editorRef.current) {
        editorRef.current.innerHTML =
          loadedContent;
        contentRef.current = loadedContent;
      }
    }, 0);
  }

  /*
   * ============================================================
   * EDITOR CONTENT
   * ============================================================
   */

  function syncEditor() {
    if (!editorRef.current) {
      return;
    }

    // Updating a ref does not cause a React render, so the caret
    // stays exactly where the user is typing.
    contentRef.current =
      editorRef.current.innerHTML;
  }

  function rememberEditorSelection() {
    const editor = editorRef.current;
    const selection = window.getSelection();

    if (
      editor &&
      selection &&
      selection.rangeCount > 0 &&
      selection.anchorNode &&
      editor.contains(selection.anchorNode)
    ) {
      selectionRangeRef.current =
        selection.getRangeAt(0).cloneRange();
    }
  }

  function restoreEditorSelection() {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection) return null;

    // Prefer the cloned range captured before the toolbar received focus.
    // The browser may collapse its live selection when a native select opens.
    let range = selectionRangeRef.current;

    if (
      !range &&
      selection.rangeCount > 0 &&
      selection.anchorNode &&
      editor.contains(selection.anchorNode)
    ) {
      range = selection.getRangeAt(0).cloneRange();
    }

    if (!range) return null;

    try {
      if (
        !editor.contains(range.startContainer) ||
        !editor.contains(range.endContainer)
      ) {
        return null;
      }

      selection.removeAllRanges();
      selection.addRange(range);
      selectionRangeRef.current = range.cloneRange();
      return range;
    } catch {
      return null;
    }
  }

  function applyFont(fontFamily: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const range = restoreEditorSelection();

    if (!range) {
      setStatus("Highlight text in the editor first, then choose a font.");
      setStatusType("error");
      return;
    }

    document.execCommand("styleWithCSS", false, "true");
    document.execCommand("fontName", false, fontFamily);

    selectionRangeRef.current = null;
    syncEditor();
    editor.focus();
  }

  function applyFontSize(size: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const range = restoreEditorSelection();

    if (!range) {
      setStatus("Highlight text in the editor first, then choose a font size.");
      setStatusType("error");
      return;
    }

    if (range.collapsed) {
      setStatus("Highlight the text you want to resize, then choose a font size.");
      setStatusType("error");
      return;
    }

    // The browser's native fontSize command reliably applies to selections
    // inside contentEditable. Convert its temporary <font> markup to clean spans.
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand("fontSize", false, "7");

    editor.querySelectorAll('font[size="7"]').forEach((fontNode) => {
      const span = document.createElement("span");
      span.style.fontSize = `${size}px`;

      while (fontNode.firstChild) {
        span.appendChild(fontNode.firstChild);
      }

      fontNode.parentNode?.replaceChild(span, fontNode);
    });

    selectionRangeRef.current = null;
    syncEditor();
    editor.focus();
  }

  function applyLineSpacing(lineHeight: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const range = restoreEditorSelection();

    if (!range) {
      setStatus("Place your cursor in a paragraph or highlight text to change its line spacing.");
      setStatusType("error");
      return;
    }

    const blockSelector =
      "p, div, h1, h2, h3, h4, h5, h6, li, blockquote, pre";

    const selectedBlocks = new Set<HTMLElement>();

    if (range.collapsed) {
      let node: Node | null = range.startContainer;
      if (node.nodeType === Node.TEXT_NODE) {
        node = node.parentElement;
      }

      while (node && node !== editor) {
        if (
          node instanceof HTMLElement &&
          node.matches(blockSelector)
        ) {
          selectedBlocks.add(node);
          break;
        }
        node = node.parentNode;
      }

      // Plain text directly inside the editor: make it a paragraph first.
      if (selectedBlocks.size === 0) {
        const paragraph = document.createElement("p");
        paragraph.appendChild(document.createElement("br"));
        editor.appendChild(paragraph);
        selectedBlocks.add(paragraph);
      }
    } else {
      editor.querySelectorAll<HTMLElement>(blockSelector).forEach((block) => {
        try {
          if (range.intersectsNode(block)) {
            selectedBlocks.add(block);
          }
        } catch {
          // Ignore nodes that are no longer part of the live editor.
        }
      });

      if (selectedBlocks.size === 0) {
        let node: Node | null = range.commonAncestorContainer;
        if (node.nodeType === Node.TEXT_NODE) {
          node = node.parentElement;
        }

        while (node && node !== editor) {
          if (
            node instanceof HTMLElement &&
            node.matches(blockSelector)
          ) {
            selectedBlocks.add(node);
            break;
          }
          node = node.parentNode;
        }
      }
    }

    selectedBlocks.forEach((block) => {
      block.style.lineHeight = lineHeight;
    });

    selectionRangeRef.current = null;
    syncEditor();
    editor.focus();
  }

  /*
   * ============================================================
   * FORMATTING
   * ============================================================
   */

  function format(
    command: string,
    value?: string
  ) {
    if (!editorRef.current) {
      return;
    }

    editorRef.current.focus();

    document.execCommand(
      command,
      false,
      value
    );

    syncEditor();
  }

  function bold() {
    format("bold");
  }

  function italic() {
    format("italic");
  }

  function underline() {
    format("underline");
  }

  function strike() {
    format("strikeThrough");
  }

  function heading() {
    format(
      "formatBlock",
      "h2"
    );
  }

  function subheading() {
    format(
      "formatBlock",
      "h3"
    );
  }

  function paragraph() {
    format(
      "formatBlock",
      "p"
    );
  }

  function center() {
    format(
      "justifyCenter"
    );
  }

  function left() {
    format(
      "justifyLeft"
    );
  }

  function right() {
    format(
      "justifyRight"
    );
  }

  function bulletList() {
    format(
      "insertUnorderedList"
    );
  }

  function numberedList() {
    format(
      "insertOrderedList"
    );
  }

  function clearFormat() {
    format(
      "removeFormat"
    );
  }

  /*
   * ============================================================
   * LINK
   * ============================================================
   */

  function openLinkBox() {
    setLinkInput("");
    setShowLinkInput(true);
  }

  function insertLink() {
    const url =
      cleanUrl(linkInput);

    if (!url) {
      return;
    }

    format(
      "createLink",
      url
    );

    setLinkInput("");
    setShowLinkInput(false);
  }

  /*
   * ============================================================
   * BANNER UPLOAD
   * ============================================================
   *
   * Uses the same "event-images" storage bucket pattern already
   * used elsewhere in the project.
   */

  function chooseBanner() {
    fileInputRef.current?.click();
  }

  async function handleBannerUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    if (!file) {
      return;
    }

    if (
      !file.type.startsWith(
        "image/"
      )
    ) {
      setStatus(
        "Please select an image file."
      );

      setStatusType("error");

      return;
    }

    setUploading(true);
    setStatus("");
    setStatusType("");

    try {
      const extension =
        file.name
          .split(".")
          .pop() ||
        "png";

      const fileName =
        `recruitment-${Date.now()}.${extension}`;

      const filePath =
        `recruitment/${fileName}`;

      const { error } =
        await supabase.storage
          .from("event-images")
          .upload(
            filePath,
            file,
            {
              cacheControl:
                "3600",
              upsert: true,
            }
          );

      if (error) {
        throw error;
      }

      const { data } =
        supabase.storage
          .from("event-images")
          .getPublicUrl(
            filePath
          );

      if (
        !data?.publicUrl
      ) {
        throw new Error(
          "Unable to create image URL."
        );
      }

      setBannerUrl(
        data.publicUrl
      );

      setStatus(
        "Banner uploaded. Publish the page to save it."
      );

      setStatusType(
        "success"
      );
    } catch (error: any) {
      console.error(
        "Banner upload error:",
        error
      );

      setStatus(
        error?.message ||
          "Banner upload failed."
      );

      setStatusType(
        "error"
      );
    }

    setUploading(false);

    /*
     * Allow selecting the same file again.
     */

    event.target.value = "";
  }

  /*
   * ============================================================
   * SAVE DRAFT
   * ============================================================
   */

  async function saveDraft() {
    if (!canManageSite(profile?.role)) {
      setStatus("You do not have permission to save this page.");
      setStatusType("error");
      return;
    }

    syncEditor();
    const editorContent =
      editorRef.current?.innerHTML ??
      contentRef.current ??
      content;

    setSaving(true);
    setStatus("");
    setStatusType("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("You must be logged in.");

      const { data: updatedRow, error } = await supabase
        .from("recruitment_page")
        .update({
          title: title.trim() || "Join Team SAGE",
          draft_content: editorContent,
          banner_url: bannerUrl.trim() || null,
          discord_url: discordUrl.trim() || null,
          updated_at: new Date().toISOString(),
          updated_by: user.id,
        })
        .eq("id", PAGE_ID)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!updatedRow) {
        throw new Error(
          "Nothing was saved. The recruitment page row was not updated. Check that row id 1 exists and that your Supabase UPDATE policy allows your account to edit it."
        );
      }

      contentRef.current = editorContent;
      setContent(editorContent);
      setStatus("Draft saved successfully.");
      setStatusType("success");
    } catch (error: any) {
      console.error("Save draft error:", error);
      setStatus(error?.message || "Failed to save the recruitment draft.");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    if (!canManageSite(profile?.role)) {
      setStatus("You do not have permission to publish this page.");
      setStatusType("error");
      return;
    }

    syncEditor();
    const editorContent =
      editorRef.current?.innerHTML ??
      contentRef.current ??
      content;
    const finalTitle = title.trim() || "Join Team SAGE";

    setSaving(true);
    setStatus("");
    setStatusType("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("You must be logged in.");

      const { data: updatedRow, error } = await supabase
        .from("recruitment_page")
        .update({
          title: finalTitle,
          content: editorContent,
          draft_content: editorContent,
          banner_url: bannerUrl.trim() || null,
          discord_url: discordUrl.trim() || null,
          updated_at: new Date().toISOString(),
          updated_by: user.id,
        })
        .eq("id", PAGE_ID)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!updatedRow) {
        throw new Error(
          "Nothing was published. The recruitment page row was not updated. Check that row id 1 exists and that your Supabase UPDATE policy allows your account to edit it."
        );
      }

      contentRef.current = editorContent;
      setContent(editorContent);
      setTitle(finalTitle);
      setStatus("Recruitment page published successfully.");
      setStatusType("success");

      await loadRecruitment();
    } catch (error: any) {
      console.error("Publish error:", error);
      setStatus(error?.message || "Failed to publish the recruitment page.");
      setStatusType("error");
    } finally {
      setSaving(false);
    }
  }

  /*
   * ============================================================
   * PREVIEW
   * ============================================================
   */

  function togglePreview() {
    syncEditor();

    setPreview(
      !preview
    );
  }

  /*
   * ============================================================
   * NOT AUTHORIZED
   * ============================================================
   */

  if (
    !loading &&
    !canManageSite(
      profile?.role
    )
  ) {
    return (
      <div className="page">
        <div
          className="admin-card"
          style={{
            maxWidth:
              "700px",
            margin:
              "60px auto",
            padding:
              "40px",
            textAlign:
              "center",
          }}
        >
          <h1>
            Access Denied
          </h1>

          <p>
            You do not have permission
            to edit the Recruitment page.
          </p>

          <button
            className="submit-btn"
            onClick={() =>
              navigate(
                "/recruitment"
              )
            }
          >
            Back to Recruitment
          </button>
        </div>
      </div>
    );
  }

  /*
   * ============================================================
   * LOADING
   * ============================================================
   */

  if (loading) {
    return (
      <div className="page">
        <div
          className="admin-card"
          style={{
            padding:
              "40px",
            textAlign:
              "center",
          }}
        >
          Loading Recruitment Editor...
        </div>
      </div>
    );
  }

  /*
   * ============================================================
   * PAGE
   * ============================================================
   */

  return (
    <div className="page">
      <div
        style={{
          maxWidth:
            "1100px",
          margin:
            "0 auto",
        }}
      >

        {/* =====================================================
            HEADER
        ===================================================== */}

        <div
          style={{
            display:
              "flex",
            justifyContent:
              "space-between",
            alignItems:
              "center",
            gap:
              "20px",
            flexWrap:
              "wrap",
            marginBottom:
              "25px",
          }}
        >
          <div>
            <h1
              style={{
                margin:
                  0,
              }}
            >
              Recruitment Editor
            </h1>

            <p
              style={{
                margin:
                  "6px 0 0",
                opacity:
                  0.7,
              }}
            >
              Manage the public Team SAGE
              recruitment page.
            </p>
          </div>

          <button
            className="submit-btn"
            onClick={() =>
              navigate(
                "/recruitment"
              )
            }
          >
            View Public Page
          </button>
        </div>

        {/* =====================================================
            STATUS
        ===================================================== */}

        {status && (
          <div
            style={{
              marginBottom:
                "20px",
              padding:
                "13px 16px",
              borderRadius:
                "8px",

              background:
                statusType ===
                "error"
                  ? "rgba(180,40,40,.18)"
                  : "rgba(40,160,90,.18)",

              border:
                statusType ===
                "error"
                  ? "1px solid rgba(255,80,80,.4)"
                  : "1px solid rgba(80,220,130,.4)",

              color:
                statusType ===
                "error"
                  ? "#ffb0b0"
                  : "#a8ffc2",
            }}
          >
            {status}
          </div>
        )}

        {/* =====================================================
            PREVIEW
        ===================================================== */}

        {preview ? (
          <div
            className="admin-card"
            style={{
              padding:
                "30px",
            }}
          >
            <div
              style={{
                display:
                  "flex",
                justifyContent:
                  "space-between",
                alignItems:
                  "center",
                gap:
                  "15px",
                flexWrap:
                  "wrap",
                marginBottom:
                  "25px",
              }}
            >
              <div>
                <h2
                  style={{
                    margin:
                      0,
                  }}
                >
                  Page Preview
                </h2>

                <p
                  style={{
                    margin:
                      "5px 0 0",
                    opacity:
                      0.6,
                  }}
                >
                  This is how the published
                  recruitment page will appear.
                </p>
              </div>

              <button
                className="submit-btn"
                onClick={
                  togglePreview
                }
              >
                Back to Editor
              </button>
            </div>

            {/* BANNER */}

            {bannerUrl && (
              <img
                src={bannerUrl}
                alt="Recruitment banner"
                style={{
                  width:
                    "100%",
                  maxHeight:
                    "450px",
                  objectFit:
                    "cover",
                  borderRadius:
                    "12px",
                  display:
                    "block",
                  marginBottom:
                    "30px",
                }}
              />
            )}

            {/* TITLE */}

            <h1>
              {title ||
                "Join Team SAGE"}
            </h1>

            {/* CONTENT */}

            <div
              className="recruitment-content"
              style={{
                fontFamily: '"Chewy", sans-serif',
                lineHeight: 1.7,
              }}
              dangerouslySetInnerHTML={{
                __html:
                  content ||
                  DEFAULT_CONTENT,
              }}
            />

            {/* DISCORD */}

            {discordUrl && (
              <div
                style={{
                  display:
                    "flex",
                  justifyContent:
                    "center",
                  marginTop:
                    "35px",
                }}
              >
                <a
                  href={cleanUrl(
                    discordUrl
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="submit-btn"
                  style={{
                    textDecoration:
                      "none",
                  }}
                  onClick={(event) =>
                    event.preventDefault()
                  }
                >
                  💬 Join Team SAGE Discord
                </a>
              </div>
            )}
          </div>
        ) : (
          /* ===================================================
             EDITOR
          =================================================== */

          <div
            className="admin-card"
            style={{
              padding:
                "30px",
            }}
          >

            {/* =================================================
                TITLE
            ================================================= */}

            <label
              style={{
                display:
                  "block",
                fontWeight:
                  700,
                marginBottom:
                  "8px",
              }}
            >
              Page Title
            </label>

            <input
              type="text"
              value={title}
              onChange={(event) =>
                setTitle(
                  event.target.value
                )
              }
              placeholder="Join Team SAGE"
              style={{
                width:
                  "100%",
                boxSizing:
                  "border-box",
                padding:
                  "12px 14px",
                borderRadius:
                  "8px",
                border:
                  "1px solid rgba(255,255,255,.15)",
                background:
                  "rgba(0,0,0,.2)",
                color:
                  "inherit",
                marginBottom:
                  "25px",
              }}
            />

            {/* =================================================
                BANNER
            ================================================= */}

            <label
              style={{
                display:
                  "block",
                fontWeight:
                  700,
                marginBottom:
                  "8px",
              }}
            >
              Banner Image
            </label>

            <div
              style={{
                display:
                  "flex",
                gap:
                  "10px",
                flexWrap:
                  "wrap",
                marginBottom:
                  "15px",
              }}
            >
              <input
                type="text"
                value={
                  bannerUrl
                }
                onChange={(event) =>
                  setBannerUrl(
                    event.target.value
                  )
                }
                placeholder="Paste banner image URL..."
                style={{
                  flex:
                    "1 1 400px",
                  padding:
                    "12px 14px",
                  borderRadius:
                    "8px",
                  border:
                    "1px solid rgba(255,255,255,.15)",
                  background:
                    "rgba(0,0,0,.2)",
                  color:
                    "inherit",
                }}
              />

              <button
                type="button"
                className="submit-btn"
                onClick={
                  chooseBanner
                }
                disabled={
                  uploading
                }
              >
                {uploading
                  ? "Uploading..."
                  : "Upload Banner"}
              </button>

              <input
                ref={
                  fileInputRef
                }
                type="file"
                accept="image/*"
                onChange={
                  handleBannerUpload
                }
                style={{
                  display:
                    "none",
                }}
              />
            </div>

            {bannerUrl && (
              <div
                style={{
                  marginBottom:
                    "25px",
                }}
              >
                <img
                  src={
                    bannerUrl
                  }
                  alt="Banner preview"
                  style={{
                    width:
                      "100%",
                    maxHeight:
                      "300px",
                    objectFit:
                      "cover",
                    borderRadius:
                      "10px",
                    display:
                      "block",
                  }}
                />

                <button
                  type="button"
                  className="delete-btn"
                  onClick={() =>
                    setBannerUrl(
                      ""
                    )
                  }
                  style={{
                    marginTop:
                      "10px",
                  }}
                >
                  Remove Banner
                </button>
              </div>
            )}

            {/* =================================================
                DISCORD
            ================================================= */}

            <label
              style={{
                display:
                  "block",
                fontWeight:
                  700,
                marginBottom:
                  "8px",
              }}
            >
              Discord Link
            </label>

            <input
              type="url"
              value={
                discordUrl
              }
              onChange={(event) =>
                setDiscordUrl(
                  event.target.value
                )
              }
              placeholder="https://discord.gg/..."
              style={{
                width:
                  "100%",
                boxSizing:
                  "border-box",
                padding:
                  "12px 14px",
                borderRadius:
                  "8px",
                border:
                  "1px solid rgba(255,255,255,.15)",
                background:
                  "rgba(0,0,0,.2)",
                color:
                  "inherit",
                marginBottom:
                  "25px",
              }}
            />

            {/* =================================================
                CONTENT
            ================================================= */}

            <label
              style={{
                display:
                  "block",
                fontWeight:
                  700,
                marginBottom:
                  "8px",
              }}
            >
              Recruitment Content
            </label>

            {/* TOOLBAR */}

            <div
              style={{
                display:
                  "flex",
                gap:
                  "5px",
                flexWrap:
                  "wrap",
                padding:
                  "10px",
                border:
                  "1px solid rgba(255,255,255,.15)",
                borderBottom:
                  "none",
                borderRadius:
                  "8px 8px 0 0",
                background:
                  "rgba(0,0,0,.2)",
              }}
            >
              <select
                aria-label="Apply font to selected text"
                defaultValue=""
                onMouseDown={rememberEditorSelection}
                onFocus={rememberEditorSelection}
                onChange={(event) => {
                  if (event.target.value) {
                    applyFont(event.target.value);
                    event.target.value = "";
                  }
                }}
                style={{
                  minWidth: "155px",
                  height: "34px",
                  padding: "0 9px",
                  borderRadius: "6px",
                  border: "1px solid rgba(255,255,255,.15)",
                  background: "rgba(0,0,0,.35)",
                  color: "inherit",
                  cursor: "pointer",
                }}
              >
                <option value="" style={{ color: "#111" }}>Choose font...</option>
                <option value="Bubblegum Sans" style={{ color: "#111" }}>Bubblegum Sans</option>
                <option value="Chewy" style={{ color: "#111" }}>Chewy</option>
                <option value="Arial" style={{ color: "#111" }}>Arial</option>
                <option value="Georgia" style={{ color: "#111" }}>Georgia</option>
                <option value="Verdana" style={{ color: "#111" }}>Verdana</option>
              </select>

              <select
                aria-label="Apply font size to selected text"
                defaultValue=""
                onMouseDown={rememberEditorSelection}
                onFocus={rememberEditorSelection}
                onChange={(event) => {
                  if (event.target.value) {
                    applyFontSize(event.target.value);
                    event.target.value = "";
                  }
                }}
                style={{
                  minWidth: "112px",
                  height: "34px",
                  padding: "0 9px",
                  borderRadius: "6px",
                  border: "1px solid rgba(255,255,255,.15)",
                  background: "rgba(0,0,0,.35)",
                  color: "inherit",
                  cursor: "pointer",
                }}
              >
                <option value="" style={{ color: "#111" }}>Font size...</option>
                <option value="12" style={{ color: "#111" }}>12 px</option>
                <option value="14" style={{ color: "#111" }}>14 px</option>
                <option value="16" style={{ color: "#111" }}>16 px</option>
                <option value="18" style={{ color: "#111" }}>18 px</option>
                <option value="20" style={{ color: "#111" }}>20 px</option>
                <option value="24" style={{ color: "#111" }}>24 px</option>
                <option value="28" style={{ color: "#111" }}>28 px</option>
                <option value="32" style={{ color: "#111" }}>32 px</option>
                <option value="36" style={{ color: "#111" }}>36 px</option>
                <option value="42" style={{ color: "#111" }}>42 px</option>
                <option value="48" style={{ color: "#111" }}>48 px</option>
              </select>

              <select
                aria-label="Adjust paragraph line spacing"
                defaultValue=""
                onMouseDown={rememberEditorSelection}
                onFocus={rememberEditorSelection}
                onChange={(event) => {
                  if (event.target.value) {
                    applyLineSpacing(event.target.value);
                    event.target.value = "";
                  }
                }}
                style={{
                  minWidth: "132px",
                  height: "34px",
                  padding: "0 9px",
                  borderRadius: "6px",
                  border: "1px solid rgba(255,255,255,.15)",
                  background: "rgba(0,0,0,.35)",
                  color: "inherit",
                  cursor: "pointer",
                }}
              >
                <option value="" style={{ color: "#111" }}>Line spacing...</option>
                <option value="1" style={{ color: "#111" }}>Single (1.0)</option>
                <option value="1.15" style={{ color: "#111" }}>Compact (1.15)</option>
                <option value="1.3" style={{ color: "#111" }}>1.3</option>
                <option value="1.5" style={{ color: "#111" }}>1.5</option>
                <option value="1.7" style={{ color: "#111" }}>1.7</option>
                <option value="2" style={{ color: "#111" }}>Double (2.0)</option>
                <option value="2.5" style={{ color: "#111" }}>2.5</option>
              </select>

              <ToolbarButton
                label="B"
                onClick={
                  bold
                }
              />

              <ToolbarButton
                label="I"
                onClick={
                  italic
                }
              />

              <ToolbarButton
                label="U"
                onClick={
                  underline
                }
              />

              <ToolbarButton
                label="S"
                onClick={
                  strike
                }
              />

              <ToolbarDivider />

              <ToolbarButton
                label="H2"
                onClick={
                  heading
                }
              />

              <ToolbarButton
                label="H3"
                onClick={
                  subheading
                }
              />

              <ToolbarButton
                label="P"
                onClick={
                  paragraph
                }
              />

              <ToolbarDivider />

              <ToolbarButton
                label="←"
                onClick={
                  left
                }
              />

              <ToolbarButton
                label="↔"
                onClick={
                  center
                }
              />

              <ToolbarButton
                label="→"
                onClick={
                  right
                }
              />

              <ToolbarDivider />

              <ToolbarButton
                label="• List"
                onClick={
                  bulletList
                }
              />

              <ToolbarButton
                label="1. List"
                onClick={
                  numberedList
                }
              />

              <ToolbarDivider />

              <ToolbarButton
                label="🔗 Link"
                onClick={
                  openLinkBox
                }
              />

              <ToolbarButton
                label="Clear"
                onClick={
                  clearFormat
                }
              />
            </div>

            {/* LINK BOX */}

            {showLinkInput && (
              <div
                style={{
                  display:
                    "flex",
                  gap:
                    "8px",
                  flexWrap:
                    "wrap",
                  padding:
                    "10px",
                  background:
                    "rgba(0,0,0,.15)",
                  border:
                    "1px solid rgba(255,255,255,.1)",
                }}
              >
                <input
                  type="url"
                  value={
                    linkInput
                  }
                  onChange={(event) =>
                    setLinkInput(
                      event.target.value
                    )
                  }
                  placeholder="https://example.com"
                  style={{
                    flex:
                      "1 1 300px",
                    padding:
                      "10px",
                    borderRadius:
                      "6px",
                    border:
                      "1px solid rgba(255,255,255,.15)",
                    background:
                      "rgba(0,0,0,.2)",
                    color:
                      "inherit",
                  }}
                  autoFocus
                />

                <button
                  type="button"
                  className="submit-btn"
                  onClick={
                    insertLink
                  }
                >
                  Insert
                </button>

                <button
                  type="button"
                  className="delete-btn"
                  onClick={() =>
                    setShowLinkInput(
                      false
                    )
                  }
                >
                  Cancel
                </button>
              </div>
            )}

            {/* EDITOR */}

            <div
              ref={
                editorRef
              }
              contentEditable
              suppressContentEditableWarning
              onInput={
                syncEditor
              }
              onBlur={
                syncEditor
              }
              dangerouslySetInnerHTML={{
                __html:
                  content ||
                  DEFAULT_CONTENT,
              }}
              style={{
                minHeight:
                  "400px",
                padding:
                  "20px",
                border:
                  "1px solid rgba(255,255,255,.15)",
                borderRadius:
                  "0 0 8px 8px",
                background:
                  "rgba(0,0,0,.15)",
                color:
                  "inherit",
                lineHeight:
                  1.7,
                outline:
                  "none",
                 fontFamily:
                   '"Chewy", sans-serif',
              }}
            />

            {/* =================================================
                DISCORD PREVIEW
            ================================================= */}

            {discordUrl && (
              <div
                style={{
                  marginTop:
                    "25px",
                }}
              >
                <label
                  style={{
                    display:
                      "block",
                    fontWeight:
                      700,
                    marginBottom:
                      "10px",
                  }}
                >
                  Discord Button Preview
                </label>

                <a
                  href={cleanUrl(
                    discordUrl
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="submit-btn"
                  style={{
                    display:
                      "inline-flex",
                    textDecoration:
                      "none",
                  }}
                  onClick={(event) =>
                    event.preventDefault()
                  }
                >
                  💬 Join Team SAGE Discord
                </a>
              </div>
            )}

            {/* =================================================
                ACTIONS
            ================================================= */}

            <div
              style={{
                display:
                  "flex",
                justifyContent:
                  "flex-end",
                gap:
                  "10px",
                flexWrap:
                  "wrap",
                marginTop:
                  "30px",
              }}
            >
              <button
                type="button"
                className="submit-btn"
                onClick={
                  togglePreview
                }
              >
                👁 Preview
              </button>

              <button
                type="button"
                className="submit-btn"
                onClick={
                  saveDraft
                }
                disabled={
                  saving
                }
              >
                {saving
                  ? "Saving..."
                  : "Save Draft"}
              </button>

              <button
                type="button"
                className="submit-btn"
                onClick={
                  publish
                }
                disabled={
                  saving
                }
              >
                {saving
                  ? "Publishing..."
                  : "Publish"}
              </button>

              <button
                type="button"
                className="delete-btn"
                onClick={() =>
                  navigate(
                    "/recruitment"
                  )
                }
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/*
 * ============================================================
 * TOOLBAR COMPONENTS
 * ============================================================
 */

function ToolbarButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      onClick={onClick}
      style={{
        minWidth:
          "38px",
        height:
          "34px",
        padding:
          "0 8px",
        borderRadius:
          "6px",
        border:
          "1px solid rgba(255,255,255,.15)",
        background:
          "rgba(255,255,255,.05)",
        color:
          "inherit",
        cursor:
          "pointer",
        fontWeight:
          label === "B" ||
          label === "I" ||
          label === "U" ||
          label === "S"
            ? 700
            : 500,
      }}
    >
      {label}
    </button>
  );
}

function ToolbarDivider() {
  return (
    <div
      style={{
        width:
          "1px",
        height:
          "28px",
        margin:
          "3px 4px",
        background:
          "rgba(255,255,255,.15)",
      }}
    />
  );
}
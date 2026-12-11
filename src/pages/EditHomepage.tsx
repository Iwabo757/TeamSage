import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

const MAX_CHARACTERS = 2000;

export default function EditHomepage() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [characterCount, setCharacterCount] = useState(0);

  const editorRef = useRef<HTMLDivElement>(null);
  const selectionRangeRef = useRef<Range | null>(null);

  useEffect(() => {
    loadMessage();

    const fontLinkId = "sage-homepage-editor-google-fonts";
    if (!document.getElementById(fontLinkId)) {
      const fontLink = document.createElement("link");
      fontLink.id = fontLinkId;
      fontLink.rel = "stylesheet";
      fontLink.href =
        "https://fonts.googleapis.com/css2?family=Bubblegum+Sans&family=Chewy&display=swap";
      document.head.appendChild(fontLink);
    }
  }, []);

  async function loadMessage() {
    const { data, error } = await supabase
      .from("homepage_message")
      .select("*")
      .eq("id", 1)
      .single();

    if (error) {
      console.error("Error loading homepage message:", error);
      return;
    }

    if (data) {
      const savedMessage = data.message || "";

      setTitle(data.title || "");
      setMessage(savedMessage);

      if (editorRef.current) {
        editorRef.current.innerHTML = savedMessage;
        setCharacterCount(editorRef.current.innerText.length);
      }
    }
  }

  function updateMessage() {
    if (!editorRef.current) return;

    const plainText = editorRef.current.innerText;

    if (plainText.length > MAX_CHARACTERS) {
      const selection = window.getSelection();

      editorRef.current.innerText = plainText.slice(0, MAX_CHARACTERS);

      if (selection) {
        selection.selectAllChildren(editorRef.current);
        selection.collapseToEnd();
      }
    }

    setMessage(editorRef.current.innerHTML);
    setCharacterCount(
      Math.min(editorRef.current.innerText.length, MAX_CHARACTERS)
    );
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

    // Prefer the range saved before a toolbar select received focus.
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

  function formatText(command: string, value?: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    restoreEditorSelection();
    document.execCommand(command, false, value);

    selectionRangeRef.current = null;
    updateMessage();
  }

  function applyFont(fontFamily: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const range = restoreEditorSelection();

    if (!range) {
      alert("Highlight text in the message first, then choose a font.");
      return;
    }

    document.execCommand("styleWithCSS", false, "true");
    document.execCommand("fontName", false, fontFamily);

    selectionRangeRef.current = null;
    updateMessage();
    editor.focus();
  }

  function applyFontSize(size: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const range = restoreEditorSelection();

    if (!range || range.collapsed) {
      alert("Highlight the text you want to resize, then choose a font size.");
      return;
    }

    // Use the native contentEditable selection command, then convert
    // its temporary font tag into a clean span with an exact pixel size.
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
    updateMessage();
    editor.focus();
  }

  function applyLineSpacing(lineHeight: string) {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const range = restoreEditorSelection();

    if (!range) {
      alert("Place your cursor in a paragraph or highlight text to change its line spacing.");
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
          // Ignore nodes that are no longer in the editor.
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
    updateMessage();
    editor.focus();
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();

    const pastedText = event.clipboardData.getData("text/plain");
    const currentText = editorRef.current?.innerText || "";

    const availableCharacters = MAX_CHARACTERS - currentText.length;

    const textToInsert = pastedText.slice(
      0,
      Math.max(0, availableCharacters)
    );

    document.execCommand("insertText", false, textToInsert);

    updateMessage();
  }

  async function save() {
    if (!editorRef.current) return;

    const { error } = await supabase
      .from("homepage_message")
      .update({
        title,
        message,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);

    if (error) {
      alert(error.message);
      return;
    }

    alert("Homepage updated successfully!");
  }

  return (
    <div className="page">
      <div className="admin-section">
        <h1>Edit Welcome Message</h1>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
        />

        <div className="rich-text-editor">
          <div className="editor-toolbar">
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
                height: "42px",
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
                height: "42px",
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
                height: "42px",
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

            <span className="toolbar-divider" />

            <button
              type="button"
              onClick={() => formatText("bold")}
              title="Bold"
            >
              <strong>B</strong>
            </button>

            <button
              type="button"
              onClick={() => formatText("italic")}
              title="Italic"
            >
              <em>I</em>
            </button>

            <button
              type="button"
              onClick={() => formatText("underline")}
              title="Underline"
            >
              <u>U</u>
            </button>

            <span className="toolbar-divider" />

            <button
              type="button"
              onClick={() => formatText("formatBlock", "h1")}
              title="Large Heading"
            >
              H1
            </button>

            <button
              type="button"
              onClick={() => formatText("formatBlock", "h2")}
              title="Medium Heading"
            >
              H2
            </button>

            <button
              type="button"
              onClick={() => formatText("formatBlock", "h3")}
              title="Small Heading"
            >
              H3
            </button>

            <button
              type="button"
              onClick={() => formatText("formatBlock", "p")}
              title="Normal Text"
            >
              Normal
            </button>

            <span className="toolbar-divider" />

            <button
              type="button"
              onClick={() => formatText("insertUnorderedList")}
              title="Bullet List"
            >
              • List
            </button>

            <button
              type="button"
              onClick={() => formatText("insertOrderedList")}
              title="Numbered List"
            >
              1. List
            </button>

            <span className="toolbar-divider" />

            <button
              type="button"
              onClick={() => formatText("justifyLeft")}
              title="Align Left"
            >
              ⬅
            </button>

            <button
              type="button"
              onClick={() => formatText("justifyCenter")}
              title="Align Center"
            >
              ↔
            </button>

            <button
              type="button"
              onClick={() => formatText("justifyRight")}
              title="Align Right"
            >
              ➡
            </button>

            <span className="toolbar-divider" />

            <button
              type="button"
              onClick={() => formatText("removeFormat")}
              title="Clear Formatting"
            >
              Clear
            </button>
          </div>

          <div
            ref={editorRef}
            className="message-editor"
            contentEditable
            suppressContentEditableWarning
            onInput={updateMessage}
            onPaste={handlePaste}
            data-placeholder="Write your welcome message..."
          />

          <div className="character-count">
            <span>
              {characterCount} / {MAX_CHARACTERS} characters
            </span>

            <span>
              {MAX_CHARACTERS - characterCount} remaining
            </span>
          </div>
        </div>

        <button
          className="submit-btn"
          onClick={save}
        >
          Save Message
        </button>
      </div>
    </div>
  );
}
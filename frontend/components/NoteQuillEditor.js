"use client";

import { forwardRef, useCallback, useEffect, useRef } from "react";
import ReactQuill from "react-quill-new";
import Quill from "quill";
import {
  applyListStartCounter,
  clearListStartCounter,
  injectListStartAttributes,
  isValidListStart,
  syncListStartStyles,
} from "../lib/note-list-start";

const Parchment = Quill.import("parchment");

class ListStartAttributor extends Parchment.Attributor {
  constructor() {
    super("list-start", "data-list-start", {
      scope: Parchment.Scope.BLOCK,
    });
  }

  canAdd(node, value) {
    return isValidListStart(value);
  }

  add(node, value) {
    const added = super.add(node, value);

    if (added) {
      applyListStartCounter(node, value);
    }

    return added;
  }

  remove(node) {
    super.remove(node);
    clearListStartCounter(node);
  }
}

if (!Quill.__noteListStartRegistered) {
  Quill.register(new ListStartAttributor(), true);
  Quill.__noteListStartRegistered = true;
}

if (!Quill.__noteSemanticHTMLPatched) {
  const originalGetSemanticHTML = Quill.prototype.getSemanticHTML;

  Quill.prototype.getSemanticHTML = function getSemanticHTMLWithListStart(
    ...args
  ) {
    const html = originalGetSemanticHTML.apply(this, args);

    if (args.length > 0) {
      return html;
    }

    return injectListStartAttributes(html, this.root);
  };

  Quill.__noteSemanticHTMLPatched = true;
}

const NoteQuillEditor = forwardRef(function NoteQuillEditor(props, forwardedRef) {
  const innerRef = useRef(null);
  const setRef = useCallback(
    (instance) => {
      innerRef.current = instance;

      if (typeof forwardedRef === "function") {
        forwardedRef(instance);
      } else if (forwardedRef) {
        forwardedRef.current = instance;
      }
    },
    [forwardedRef]
  );

  useEffect(() => {
    const editor = innerRef.current?.getEditor?.();

    if (!editor) {
      return undefined;
    }

    const sync = () => syncListStartStyles(editor.root);
    sync();
    editor.on("text-change", sync);

    return () => {
      if (editor && typeof editor.off === "function") {
        editor.off("text-change", sync);
      }
    };
  }, []);

  return <ReactQuill ref={setRef} {...props} />;
});

NoteQuillEditor.displayName = "NoteQuillEditor";

export default NoteQuillEditor;

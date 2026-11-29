import { Mark, mergeAttributes } from "@tiptap/core";
import type { CritiqueIssueType } from "./types";

export interface CritiqueHighlightAttributes {
  critiqueId: string;
  issueType: CritiqueIssueType;
  reason: string;
  suggestedRewrite: string;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    critiqueHighlight: {
      setCritiqueHighlight: (attrs: CritiqueHighlightAttributes) => ReturnType;
      unsetCritiqueHighlight: () => ReturnType;
    };
  }
}

function getHighlightClass(issueType: string | null | undefined): string {
  const upper = String(issueType || "").toUpperCase();
  const isRed = upper === "KURANG_DATA" || upper === "LOGIKA_LEMAH";
  return isRed
    ? "critique-highlight critique-highlight--red"
    : "critique-highlight critique-highlight--yellow";
}

export const CritiqueHighlight = Mark.create({
  name: "critiqueHighlight",
  inclusive: false,
  spanning: true,
  excludes: "critiqueHighlight",

  addAttributes() {
    return {
      critiqueId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-critique-id"),
        renderHTML: (attributes) =>
          attributes.critiqueId
            ? { "data-critique-id": attributes.critiqueId }
            : {},
      },
      issueType: {
        default: "KURANG_DATA",
        parseHTML: (element) =>
          element.getAttribute("data-issue-type") || "KURANG_DATA",
        renderHTML: (attributes) => ({
          "data-issue-type": attributes.issueType || "KURANG_DATA",
        }),
      },
      reason: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-reason") || "",
        renderHTML: (attributes) => ({
          "data-reason": attributes.reason || "",
        }),
      },
      suggestedRewrite: {
        default: "",
        parseHTML: (element) =>
          element.getAttribute("data-suggested-rewrite") || "",
        renderHTML: (attributes) => ({
          "data-suggested-rewrite": attributes.suggestedRewrite || "",
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "mark[data-critique-id]",
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const issueType = HTMLAttributes["data-issue-type"];
    return [
      "mark",
      mergeAttributes(HTMLAttributes, {
        class: getHighlightClass(issueType),
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setCritiqueHighlight:
        (attributes) =>
        ({ commands }) => {
          return commands.setMark(this.name, attributes);
        },
      unsetCritiqueHighlight:
        () =>
        ({ commands }) => {
          return commands.unsetMark(this.name);
        },
    };
  },
});

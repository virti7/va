import type { PluginObj, NodePath } from "@babel/core";
import * as t from "@babel/types";

type PluginState = {
  file: { opts: { filename?: string } };
  mekuIdCounts?: Record<string, number>;
};

function getTagName(
  nodeName: t.JSXIdentifier | t.JSXMemberExpression | t.JSXNamespacedName,
) {
  if (t.isJSXIdentifier(nodeName)) return nodeName.name;

  if (t.isJSXMemberExpression(nodeName)) {
    const parts: string[] = [];
    let curr: t.JSXMemberExpression | t.JSXIdentifier | null = nodeName;

    while (curr && t.isJSXMemberExpression(curr)) {
      parts.unshift(curr.property.name);
      curr = curr.object as t.JSXMemberExpression | t.JSXIdentifier | null;
    }

    if (curr && t.isJSXIdentifier(curr)) {
      parts.unshift(curr.name);
    }

    return parts.join(".");
  }

  return null;
}

function createIframeCheck() {
  return t.logicalExpression(
    "&&",
    t.binaryExpression(
      "!==",
      t.unaryExpression("typeof", t.identifier("window"), true),
      t.stringLiteral("undefined"),
    ),
    t.binaryExpression(
      "!==",
      t.memberExpression(t.identifier("window"), t.identifier("self")),
      t.memberExpression(t.identifier("window"), t.identifier("top")),
    ),
  );
}

function normalizePath(filePath: string) {
  return filePath.replace(/\\/g, "/").replace(/^\/+/, "");
}

export default function mekuTagPlugin(): PluginObj<PluginState> {
  return {
    name: "meku-tag-plugin",

    visitor: {
      JSXOpeningElement(
        path: NodePath<any>,
        state: PluginState,
      ) {
        const node = path.node;

        if (
          node.attributes.some(
            (attr: any) =>
              t.isJSXAttribute(attr) &&
              t.isJSXIdentifier(attr.name) &&
              attr.name.name === "data-meku-id",
          )
        ) {
          return;
        }

        const tagName = getTagName(node.name);
        if (!tagName) return;
        // Document and head tags: not editable, and hoisted head tags are matched by their attributes
        if (["html", "head", "body", "title", "meta", "link", "script", "style", "base", "noscript"].includes(tagName)) return;

        const filename = state.file?.opts?.filename?.split("?")[0];
        if (!filename) return;

        const line = node.loc?.start?.line ?? 0;
        const column = node.loc?.start?.column ?? 0;

        const filePath = normalizePath(filename.replace(process.cwd(), ""));

        const baseId = `${filePath}:${line}:${column}`;

        const counts =
          (state.mekuIdCounts = state.mekuIdCounts ?? Object.create(null));

        const prevCount = counts[baseId] ?? 0;
        counts[baseId] = prevCount + 1;

        const lovId = prevCount === 0 ? baseId : `${baseId}-${prevCount}`;

        const attrs: Record<string, string> = {
          "data-meku-id": lovId,
          "data-meku-name": tagName,
          "data-component-path": filePath,
          "data-component-line": String(line),
        };

        for (const [key, value] of Object.entries(attrs)) {
          node.attributes.push(
            t.jsxAttribute(
              t.jsxIdentifier(key),
              t.jsxExpressionContainer(
                t.conditionalExpression(
                  createIframeCheck(),
                  t.stringLiteral(value),
                  t.identifier("undefined"),
                ),
              ),
            ),
          );
        }
      },
    },
  };
}
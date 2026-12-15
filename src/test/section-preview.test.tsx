import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { SectionPreview, SectionTypePicker } from "@/components/admin/section-preview";
import { SECTION_TYPES, type PageSection, type SectionType } from "@/lib/cms";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));

const TYPES = SECTION_TYPES;
const FIRST = TYPES[0] ?? { value: "rich_text" as SectionType, label: "Rich text", hint: "" };
const SECOND = TYPES[1] ?? FIRST;
const SAFE = TYPES.find((entry) => entry.value === "rich_text") ?? FIRST;

function previewSection(): PageSection {
  return {
    id: "preview",
    key: "preview",
    type: SAFE.value,
    title: "Section title",
    subtitle: "Section subtitle.",
    imageUrl: "",
    visible: true,
    sortOrder: 0,
    config: {},
  };
}

function renderPicker(value: SectionType = FIRST.value) {
  const onSelect = vi.fn();
  const onPreview = vi.fn();
  const onDismiss = vi.fn();
  render(
    <SectionTypePicker
      types={TYPES}
      value={value}
      onSelect={onSelect}
      onPreview={onPreview}
      onDismiss={onDismiss}
    />,
  );
  const trigger = screen.getByRole("button", { name: /type/i });
  return { trigger, onSelect, onPreview, onDismiss };
}

describe("section type picker", () => {
  it("starts closed with the current type on the trigger", () => {
    const { trigger } = renderPicker();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent(FIRST.label);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("opens on click and lists every section type", () => {
    const { trigger } = renderPicker();
    fireEvent.click(trigger);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(TYPES.length);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("previews the option that is hovered", () => {
    const { trigger, onPreview } = renderPicker();
    fireEvent.click(trigger);
    const second = screen.getAllByRole("option")[1];
    if (!second) throw new Error("expected a second option");
    fireEvent.mouseEnter(second);
    expect(onPreview).toHaveBeenCalledWith(SECOND.value);
  });

  it("selects a type on click and closes the list", () => {
    const { trigger, onSelect } = renderPicker();
    fireEvent.click(trigger);
    const second = screen.getAllByRole("option")[1];
    if (!second) throw new Error("expected a second option");
    fireEvent.click(second);
    expect(onSelect).toHaveBeenCalledWith(SECOND.value);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("marks the current type as selected", () => {
    const { trigger } = renderPicker(SECOND.value);
    fireEvent.click(trigger);
    const selected = screen
      .getAllByRole("option")
      .filter((option) => option.getAttribute("aria-selected") === "true");
    expect(selected).toHaveLength(1);
    expect(selected[0]).toHaveTextContent(SECOND.label);
  });

  it("opens on ArrowDown, moves focus with the arrows and picks with Enter", async () => {
    const { trigger, onPreview } = renderPicker();
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });

    const options = await screen.findAllByRole("option");
    expect(options[0]).toHaveFocus();

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
    expect(options[1]).toHaveFocus();
    expect(onPreview).toHaveBeenLastCalledWith(SECOND.value);

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Enter" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("closes the list on Escape and on an outside click", () => {
    const { trigger, onDismiss } = renderPicker();
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(onDismiss).toHaveBeenCalled();
  });

  it("reports the list state so the dialog keeps Escape for the list", () => {
    const onOpenChange = vi.fn();
    render(
      <SectionTypePicker
        types={TYPES}
        value={FIRST.value}
        onSelect={() => {}}
        onPreview={() => {}}
        onDismiss={() => {}}
        onOpenChange={onOpenChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /type/i }));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    fireEvent.keyDown(screen.getByRole("button", { name: /type/i }), { key: "Escape" });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});

describe("section live preview", () => {
  it("paints the storefront section inside a scaled frame", () => {
    const { container } = render(
      <SectionPreview
        meta={SAFE}
        section={previewSection()}
        data={{}}
        mode="selected"
        configKeys={[]}
      />,
    );
    const canvas = container.querySelector('[aria-hidden="true"]');
    expect(canvas).not.toBeNull();
    expect((canvas as HTMLElement).style.width).toBe("1200px");
    expect((canvas as HTMLElement).innerHTML.length).toBeGreaterThan(0);
    // Decorative copy: never focusable, never announced.
    expect(canvas).toHaveAttribute("inert");
  });

  it("labels the pane as a hover or a selected preview", () => {
    const { rerender } = render(
      <SectionPreview
        meta={SAFE}
        section={previewSection()}
        data={{}}
        mode="selected"
        configKeys={[]}
      />,
    );
    expect(screen.getByText("Selected type")).toBeInTheDocument();

    rerender(
      <SectionPreview
        meta={SAFE}
        section={previewSection()}
        data={{}}
        mode="hover"
        configKeys={[]}
      />,
    );
    expect(screen.getByText("Hover preview")).toBeInTheDocument();
  });

  it("surfaces a config problem without hiding the preview", () => {
    render(
      <SectionPreview
        meta={SAFE}
        section={previewSection()}
        data={{}}
        mode="selected"
        configIssue="Config (JSON) is not valid yet."
        configKeys={["eyebrow"]}
      />,
    );
    expect(screen.getByText("Config (JSON) is not valid yet.")).toBeInTheDocument();
    expect(screen.getByText(SAFE.label)).toBeInTheDocument();
  });
});

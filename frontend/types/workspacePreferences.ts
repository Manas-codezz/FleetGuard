export interface WorkspaceAppearance {
  theme: "dark" | "light";
  language: "en" | "hi";
}

export type SavedWorkspacePreferences = {
  [Field in keyof WorkspaceAppearance]: WorkspaceAppearance[Field] | null;
};

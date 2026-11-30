import {
  type ThemeButtonProps,
  type ThemeIconProps,
  ThemeProvider,
} from "@omerdlw/base-framework/theme";

// The app hands its own components to the modules; each one is optional and
// must accept the props the modules pass.
function Button(props: ThemeButtonProps) {
  return <button {...props} />;
}

function Icon({ icon, size }: ThemeIconProps) {
  return <i data-icon={icon} style={{ width: size }} />;
}

export const app = (
  <ThemeProvider
    components={{ Button, Icon }}
    icons={{ close: "x:close", danger: "x:danger" }}
    themes={[]}
  />
);

export const wrong = (
  // @ts-expect-error an unknown framework icon key
  <ThemeProvider icons={{ shut: "x:close" }} themes={[]} />
);

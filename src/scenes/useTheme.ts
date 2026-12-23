// Colours and fonts for the current video (issue #3). Video.tsx provides the theme;
// anything rendered outside it gets the default dark theme.
import { createContext, useContext } from "react";
import { darkTheme, type Theme } from "../theme";

export const ThemeContext = createContext<Theme>(darkTheme);

export const useTheme = (): Theme => useContext(ThemeContext);

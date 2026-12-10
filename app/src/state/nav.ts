import { createContext, useContext } from 'react';

/** Opens the profile screen (it holds what used to be the Settings tab). */
export const ProfileNav = createContext<() => void>(() => {});
export const useOpenProfile = () => useContext(ProfileNav);

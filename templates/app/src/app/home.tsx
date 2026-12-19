"use client";

import { useActions } from "@omerdlw/base-framework/action";
import { useMutation, useQuery } from "@omerdlw/base-framework/data";
import { usePage } from "@omerdlw/base-framework/kernel";
import { usePreferences } from "@omerdlw/base-framework/preferences";
import {
  defineModal,
  ModalContainer,
  type ModalContainerProps,
  useModal,
} from "@omerdlw/base-framework/modal";
import { useToast } from "@omerdlw/base-framework/notification";
import { useScene } from "@omerdlw/base-framework/scene";

import { sceneEnter, sceneExit } from "@/design/motion/scene";

import { sayHello } from "./actions";
import { appPreferences } from "./preferences";
import { serverTimeQuery } from "./queries";

const BUTTON =
  "h-10 cursor-pointer rounded-full bg-white/5 px-5 text-sm font-medium ring-1 ring-inset ring-white/10 hover:bg-white/10";

function Hello({
  close,
  header,
}: Pick<ModalContainerProps, "close" | "header">) {
  return (
    <ModalContainer close={close} header={header}>
      <p className="p-4 text-sm text-zinc-400">
        Modals stack, trap focus and lock scrolling.
      </p>
    </ModalContainer>
  );
}

const helloModal = defineModal({
  component: Hello,
  position: { desktop: "center", mobile: "bottom" },
  title: "Hello",
});

export function HomeView() {
  usePage({
    title: "Home",
    dock: {
      description: "Built on Base Framework",
      icon: "lucide:house",
    },
  });
  const toast = useToast();
  const [openHello] = useModal(helloModal);
  const [preferences, setPreferences] = usePreferences(appPreferences);
  const serverTime = useQuery(serverTimeQuery, undefined);
  const hello = useMutation(sayHello, {
    onError: (error) =>
      toast(typeof error === "string" ? error : "Something went wrong"),
    onSuccess: (message) => toast(message),
  });
  useActions([
    {
      icon: "lucide:check",
      id: "home.save",
      in: ["dock", "menu", "palette"],
      label: "Show a toast",
      run: () => toast("Saved"),
      shortcut: "s",
    },
    {
      icon: "lucide:panel-top",
      id: "home.hello",
      in: ["menu", "palette"],
      label: "Open a modal",
      run: () => openHello(),
      shortcut: "m",
    },
    {
      icon: "lucide:sparkles",
      id: "home.animations",
      label: preferences.animations
        ? "Turn page animations off"
        : "Turn page animations on",
      run: () => setPreferences({ animations: !preferences.animations }),
    },
    {
      icon: "lucide:hand",
      id: "home.hello-server",
      label: "Say hello from the server",
      run: () => hello.run({ name: "Base" }),
    },
    {
      icon: "lucide:refresh-cw",
      id: "home.time",
      label: "Refresh server time",
      run: () => serverTime.refresh(),
      shortcut: "r",
    },
  ]);
  const scene = useScene({
    disabled: !preferences.animations,
    enter: sceneEnter,
    exit: sceneExit,
    parts: ["title", "copy", "actions"],
  });

  return (
    <main
      className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 pb-40"
      ref={scene.ref}
    >
      <h1 className="text-3xl font-semibold" {...scene.part("title")}>
        Base App
      </h1>
      <p className="text-zinc-400" {...scene.part("copy")}>
        The dock at the bottom comes from usePage. Press Cmd+K or Ctrl+K for the
        command palette. Edit src/app/home.tsx to start.
      </p>
      <p className="text-sm text-zinc-500" {...scene.part("copy")}>
        Server time:{" "}
        {serverTime.data
          ? new Date(serverTime.data.time).toLocaleTimeString()
          : "loading"}
      </p>
      <div className="flex gap-3" {...scene.part("actions")}>
        <button className={BUTTON} onClick={() => toast("Saved")} type="button">
          Show a toast
        </button>
        <button
          className={BUTTON}
          onClick={() => void openHello()}
          type="button"
        >
          Open a modal
        </button>
      </div>
    </main>
  );
}

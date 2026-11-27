import { Button, Text } from "@react-email/components";
import { EmailLayout, emailStyles as s } from "./layout";

export interface ActionEmailProps {
  preview: string;
  title: string;
  intro: string;
  actionLabel: string;
  actionUrl: string;
  footnote?: string;
}

/** Generic transactional email with a single call to action. */
export function ActionEmail({ preview, title, intro, actionLabel, actionUrl, footnote }: ActionEmailProps) {
  return (
    <EmailLayout preview={preview}>
      <Text style={s.h1}>{title}</Text>
      <Text style={s.p}>{intro}</Text>
      <Button href={actionUrl} style={s.button}>
        {actionLabel}
      </Button>
      <Text style={{ ...s.muted, marginTop: 20 }}>
        Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur : {actionUrl}
      </Text>
      {footnote ? <Text style={s.muted}>{footnote}</Text> : null}
    </EmailLayout>
  );
}

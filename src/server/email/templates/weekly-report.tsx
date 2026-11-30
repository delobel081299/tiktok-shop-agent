import { Button, Column, Row, Section, Text } from "@react-email/components";
import { EmailLayout, emailStyles as s } from "./layout";

export interface WeeklyReportProps {
  brandName: string;
  weekLabel: string;
  summary: string;
  kpis: { label: string; value: string; delta?: string }[];
  recommendations: { title: string; rationale: string }[];
  topCreators: { handle: string; gmv: string }[];
  dashboardUrl: string;
}

export function WeeklyReportEmail(p: WeeklyReportProps) {
  return (
    <EmailLayout preview={`Votre semaine TikTok Shop, ${p.weekLabel.toLowerCase()}`}>
      <Text style={s.h1}>Rapport hebdomadaire de {p.brandName}</Text>
      <Text style={s.muted}>{p.weekLabel}</Text>
      <Text style={s.p}>{p.summary}</Text>
      <Section style={{ margin: "8px 0 20px" }}>
        <Row>
          {p.kpis.map((k) => (
            <Column key={k.label} style={{ padding: "10px 8px", backgroundColor: "#f2f5f4", borderRadius: 10 }}>
              <Text style={{ ...s.muted, margin: 0 }}>{k.label}</Text>
              <Text style={{ fontSize: 18, fontWeight: 700, margin: "4px 0 0", color: s.colors.ink }}>{k.value}</Text>
              {k.delta ? <Text style={{ ...s.muted, margin: 0 }}>{k.delta}</Text> : null}
            </Column>
          ))}
        </Row>
      </Section>
      {p.recommendations.length > 0 ? (
        <>
          <Text style={{ ...s.p, fontWeight: 700 }}>Recommandations de la semaine</Text>
          {p.recommendations.map((r, i) => (
            <Text key={i} style={s.p}>
              <strong>{r.title}</strong>
              <br />
              {r.rationale}
            </Text>
          ))}
        </>
      ) : null}
      {p.topCreators.length > 0 ? (
        <>
          <Text style={{ ...s.p, fontWeight: 700 }}>Meilleurs créateurs</Text>
          {p.topCreators.map((c) => (
            <Text key={c.handle} style={{ ...s.p, margin: "0 0 4px" }}>
              @{c.handle} : {c.gmv}
            </Text>
          ))}
        </>
      ) : null}
      <Button href={p.dashboardUrl} style={{ ...s.button, marginTop: 16 }}>
        Ouvrir le tableau de bord
      </Button>
    </EmailLayout>
  );
}

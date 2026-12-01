import type { ReactNode } from 'react'
import { Database, ExternalLink, FlaskConical, Image as ImageIcon, Scale, ShieldAlert, ShieldCheck, Type } from 'lucide-react'
import { Btn, Disclosure, Panel, SectionHead, Tag, cx } from '../components/ui'
import { localizeAttribution, useI18n } from '../i18n'
import {
  DATA_SOURCES,
  DRIVERS,
  IMAGE_CREDITS,
  PORTRAIT_AUDIT,
  RATINGS_META,
  SOURCES_META,
} from '../data/drivers'
import type { ImageCredit } from '../types'

const ISSUE_LABEL: Record<NonNullable<ImageCredit['auditIssues']>[number], { en: string; zh: string }> = {
  season: { en: 'Season', zh: '赛季不符' },
  team: { en: 'Team', zh: '车队不符' },
  attire: { en: 'Attire', zh: '非比赛服' },
  context: { en: 'Context', zh: '非定妆场景' },
}

function SourceCard({ source }: { source: (typeof DATA_SOURCES)[number] }) {
  const { lang } = useI18n()
  const zh = lang === 'zh'
  return (
    <div className="min-w-0 border border-line/70 bg-base/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="font-display text-[14px] font-semibold tracking-[0.08em] text-ink">
          {zh && source.nameZh ? source.nameZh : source.name}
        </div>
        <Tag tone="mute">{source.retrievedAt}</Tag>
      </div>
      <div className="mt-1 font-mono text-[13px] tracking-[0.14em] text-mute">
        {source.publisher}
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-mute">
        {zh && source.usageZh ? source.usageZh : source.usage}
      </p>
      <p className="mt-2 border-l border-edge pl-2 text-[13px] leading-relaxed text-dim">
        {zh && source.licenseZh ? source.licenseZh : source.license}
      </p>
      <a
        href={source.url}
        target="_blank"
        rel="noreferrer"
        className="mt-3 flex items-start gap-1.5 font-mono text-[13px] tracking-[0.08em] text-cyan hover:underline"
      >
        <span className="min-w-0 break-all">{source.url}</span>
        <ExternalLink size={12} className="mt-1 shrink-0" />
      </a>
    </div>
  )
}

function MethodRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-line/60 py-3 md:grid-cols-[180px_minmax(0,1fr)] md:gap-6">
      <div className="font-mono text-[13px] tracking-[0.16em] text-mute">{label}</div>
      <div className="text-[14px] leading-relaxed text-ink/90">{children}</div>
    </div>
  )
}

export default function Sources() {
  const { lang, tr } = useI18n()
  const creditRows = DRIVERS.map((d) => ({ driver: d, credit: IMAGE_CREDITS[d.portraitCreditId] })).filter(
    (x) => x.credit,
  )
  const zh = lang === 'zh'

  return (
    <div className="mx-auto w-full max-w-[1280px] px-5 pb-20 pt-10 lg:px-8">
      <SectionHead
        index="07"
        title={tr('Sources & Credits', '数据与版权')}
        description={tr(
          `Season ${SOURCES_META.season} · data ${SOURCES_META.dataVersion} · retrieved ${SOURCES_META.retrievedAt}`,
          `${SOURCES_META.season} 赛季 · 数据 ${SOURCES_META.dataVersion} · 获取于 ${SOURCES_META.retrievedAt}`,
        )}
        right={
          <Btn to="/drivers" variant="dark" className="btn-sm">
            {tr('Driver Lab', '车手实验室')}
          </Btn>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Panel>
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <Database size={13} className="text-red" />
              <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
                {tr('Data sources', '数据来源')}
              </div>
              <span className="ml-auto font-mono text-[12px] tracking-[0.16em] text-mute">
                {DATA_SOURCES.length} {tr('SOURCES', '个来源')}
              </span>
            </div>
            <div className="grid gap-3 p-4 md:grid-cols-2">
              {DATA_SOURCES.map((s) => (
                <SourceCard key={s.id} source={s} />
              ))}
            </div>
          </Panel>

          <Panel>
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <FlaskConical size={13} className="text-cyan" />
              <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
                {tr('Model methodology', '模型方法')}
              </div>
              <span className="ml-auto font-mono text-[12px] tracking-[0.16em] text-mute">
                {tr('APEX LAB — Estimated Driver Rating', 'APEX LAB — 车手评级估计')}
              </span>
            </div>
            <div className="p-4">
              <div className="mb-3 border border-amber/30 bg-amber/5 p-3 text-[14px] leading-relaxed text-amber">
                {tr(
                  'Ratings are APEX LAB estimates computed from public 2025 session data. They are not official F1 ratings, and the simulation itself is illustrative.',
                  '评级是 APEX LAB 基于 2025 公开赛季数据计算的估计值，并非官方 F1 评级；模拟本身为示意性模型。',
                )}
              </div>
              <MethodRow label={tr('Real data', '真实数据')}>
                {tr(
                  `${SOURCES_META.season} race results, grids, qualifying times, statuses and final standings are imported from Jolpica F1. Driver numbers, teams and mid-season team changes come from the same classification. Retrieved ${SOURCES_META.retrievedAt}.`,
                  `${SOURCES_META.season} 赛季的比赛结果、发车位、排位赛时间、完赛状态与最终积分榜均来自 Jolpica F1。车号、车队及赛季中换队信息同源于该分类数据。获取日期：${SOURCES_META.retrievedAt}。`,
                )}
              </MethodRow>
              <MethodRow label={tr('Estimated ratings', '估计评级')}>
                {tr(
                  'Six ratings — qualifying, race pace, consistency, wet skill, tyre management, overtaking — are normalized 0–100 from OpenF1 session data. Teammate comparison controls most of the car effect; field gaps control the rest. Every rating carries a sample count and confidence. Insufficient data is marked estimated or N/A.',
                  '排位、正赛速度、稳定性、雨战、轮胎管理、超车共六项评级，由 OpenF1 会话数据归一化至 0–100。主要采用队友对比控制赛车差异，辅以全场差距；每项评级附样本量与置信度，数据不足时标注为估计值或 N/A。',
                )}
              </MethodRow>
              <MethodRow label={tr('Simulation', '模拟参数')}>
                {tr(
                  'Car performance, tyre wear, fuel mass, weather transitions, pit loss and race dynamics are illustrative engineering approximations, not F1 team data. The lap model is a quasi-steady-state point-mass solver; ratings feed the speed profile, wear, mistake and overtaking probabilities.',
                  '赛车性能、轮胎磨损、燃油质量、天气转变、进站损失与比赛动态均为示意性工程近似，并非车队数据。圈速模型为准稳态质点求解器；评级会影响速度曲线、磨损、失误与超车概率。',
                )}
              </MethodRow>
              <MethodRow label={tr('Limitations', '局限')}>
                <ul className="space-y-1.5">
                  {RATINGS_META.methodology.limitations.map((l) => (
                    <li key={l} className="flex gap-2">
                      <span className="mt-[6px] h-1 w-1 shrink-0 bg-edge" />
                      <span>{zh ? translateLimitation(l) : l}</span>
                    </li>
                  ))}
                </ul>
              </MethodRow>
              <details className="mt-3 border border-line/70 bg-base/30">
                <summary className="cursor-pointer px-3 py-2 font-mono text-[13px] tracking-[0.16em] text-mute hover:text-ink">
                  {tr('Full rating formulas', '完整评级方法')}
                </summary>
                <div className="space-y-2 border-t border-line/60 p-3 text-[14px] leading-relaxed text-mute">
                  {(
                    [
                      ['qualifying', tr('Qualifying', '排位')],
                      ['racePace', tr('Race pace', '正赛速度')],
                      ['consistency', tr('Consistency', '稳定性')],
                      ['wetSkill', tr('Wet skill', '雨战能力')],
                      ['tyreManagement', tr('Tyre management', '轮胎管理')],
                      ['overtaking', tr('Overtaking', '超车')],
                      ['normalization', tr('Normalization', '归一化')],
                    ] as const
                  ).map(([key, label]) => (
                    <p key={key}>
                      <span className="font-mono text-[13px] tracking-[0.12em] text-ink">
                        {label}:
                      </span>{' '}
                      {zh ? METHOD_ZH[key] ?? RATINGS_META.methodology[key] : RATINGS_META.methodology[key]}
                    </p>
                  ))}
                </div>
              </details>
            </div>
          </Panel>

          <Panel>
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <ShieldCheck size={13} className="text-green" />
              <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
                {tr('Disclaimer', '免责声明')}
              </div>
            </div>
            <div className="p-4">
              <p className="border-l-2 border-red/60 pl-3 text-[14px] leading-relaxed text-ink/90">
                {zh
                  ? 'APEX LAB 是独立的教育类赛车模拟项目，与 Formula 1、FIA 或任何 Formula 1 车队均无关联、未获其背书或赞助。所有第三方数据与媒体均受各自许可及知识产权约束。'
                  : SOURCES_META.disclaimer}
              </p>
              <p className="mt-3 border-l-2 border-line pl-3 text-[13px] leading-relaxed text-dim">
                {zh
                  ? '车队与车手名称均为事实性引用。车队配色为基于公开品牌视觉整理出的近似值。本构建不包含 Formula 1、FIA 或任何车队标志，亦不暗示任何关联关系。'
                  : SOURCES_META.brandingNote}
              </p>
            </div>
          </Panel>
        </div>

        <Panel className="min-w-0">
          <div className="flex items-center gap-2 border-b border-line px-4 py-3">
            <ImageIcon size={13} className="text-amber" />
            <div className="font-display text-[14px] font-semibold tracking-[0.14em] text-ink">
              {tr('Image credits', '图片版权')}
            </div>
            <span className="ml-auto font-mono text-[12px] tracking-[0.16em] text-mute">
              {creditRows.length} {tr('PORTRAITS', '张肖像')}
            </span>
          </div>

          <div className="border-b border-amber/30 bg-amber/5 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldAlert size={13} className="text-amber" />
              <span className="font-mono text-[13px] tracking-[0.12em] text-amber">
                {tr(
                  `Portrait audit ${PORTRAIT_AUDIT.verifiedCount}/${PORTRAIT_AUDIT.totalCount} verified`,
                  `定妆照审查 ${PORTRAIT_AUDIT.verifiedCount}/${PORTRAIT_AUDIT.totalCount} 合格`,
                )}
              </span>
              <span className="border border-amber/40 bg-amber/10 px-1.5 py-[1px] font-mono text-[11px] tracking-[0.12em] text-amber">
                {tr('OFFICIAL PORTRAITS NOT LICENSED', '官方定妆照未获授权')}
              </span>
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-amber/90">
              {tr(
                'Official F1 and team portraits are rights-managed. Licensed Commons editorial photos are used instead, and every season, team, attire or context deviation is labelled below.',
                'F1 官方与车队定妆照受版权管理。当前改用 Commons 授权编辑照片，并在下方逐张标注赛季、车队、着装或场景差异。',
              )}
            </p>
            <Disclosure summary={tr('Official sources & blockers', '官方候选与阻塞点')} className="mt-2">
              <ul className="space-y-2">
                {PORTRAIT_AUDIT.officialSources.map((s) => (
                  <li key={s.id} className="border-l border-amber/30 pl-2">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[12px] tracking-[0.08em] text-cyan hover:underline"
                    >
                      {zh && s.nameZh ? s.nameZh : s.name} <ExternalLink size={9} />
                    </a>
                    <p className="text-[12px] leading-snug text-mute">
                      {zh && s.ownerZh ? s.ownerZh : s.owner} — {zh && s.blockerZh ? s.blockerZh : s.blocker}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] leading-relaxed text-amber">
                {zh ? PORTRAIT_AUDIT.nextStepsZh : PORTRAIT_AUDIT.nextSteps}
              </p>
            </Disclosure>
          </div>

          <div className="divide-y divide-line/60">
            {creditRows.map(({ driver, credit }) => (
              <div key={driver.id} className="flex gap-3 p-3">
                <div
                  className="h-14 w-12 shrink-0 overflow-hidden border border-line bg-surface"
                  style={{ boxShadow: `inset 0 -3px 0 ${driver.color}` }}
                >
                  <img
                    src={driver.portrait}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-display text-[14px] font-semibold tracking-[0.06em] text-ink">
                      {driver.name}
                    </span>
                    <span
                      className={cx(
                        'shrink-0 border px-1.5 py-[1px] font-mono text-[11px] tracking-[0.1em]',
                        credit.verificationStatus === 'verified-2025'
                          ? 'border-green/40 bg-green/10 text-green'
                          : 'border-amber/40 bg-amber/10 text-amber',
                      )}
                    >
                      {credit.verificationStatus === 'verified-2025'
                        ? tr('VERIFIED 2025', '2025 合格')
                        : tr('ARCHIVE PHOTO', '档案照')}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[12px] tracking-[0.1em] text-mute">
                    {zh ? localizeAttribution(credit.author) : credit.author} · {credit.license}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[12px] tracking-[0.06em] text-dim">
                    <span>{credit.seasonAtCapture ?? '—'}</span>
                    <span className="text-edge">/</span>
                    <span>{credit.teamAtCapture ?? '—'}</span>
                    {credit.context && (
                      <>
                        <span className="text-edge">/</span>
                        <span>{zh ? credit.context.zh : credit.context.en}</span>
                      </>
                    )}
                    {(credit.auditIssues ?? []).map((issue) => (
                      <span
                        key={issue}
                        className="border border-amber/30 px-1 py-[1px] text-[11px] tracking-[0.08em] text-amber"
                      >
                        {zh ? ISSUE_LABEL[issue].zh : ISSUE_LABEL[issue].en}
                      </span>
                    ))}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <a
                      href={credit.originalSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[12px] tracking-[0.1em] text-cyan hover:underline"
                    >
                      {tr('Source file', '来源文件')} <ExternalLink size={9} />
                    </a>
                    <a
                      href={credit.licenseUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[12px] tracking-[0.1em] text-mute hover:text-ink"
                    >
                      {tr('Licence', '许可协议')}
                    </a>
                  </div>
                  <p className="mt-1 text-[13px] leading-snug text-dim">
                    {zh ? localizeAttribution(credit.attribution) : credit.attribution}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-start gap-2 border-t border-line p-3">
            <Type size={12} className="mt-[3px] shrink-0 text-cyan" />
            <div className="text-[13px] leading-relaxed text-dim">
              <span className="font-mono tracking-[0.1em] text-mute">
                {tr('TYPEFACES', '字体')}
              </span>
              <br />
              {tr(
                'DM Sans (Latin, numerals) + Noto Sans SC (Chinese) — self-hosted under the SIL Open Font License 1.1.',
                'DM Sans（拉丁与数字）+ Noto Sans SC（中文）— 以 SIL Open Font License 1.1 自托管部署。',
              )}
            </div>
          </div>
          <div className="flex items-start gap-2 border-t border-line p-3 text-[13px] leading-relaxed text-dim">
            <Scale size={12} className="mt-[2px] shrink-0" />
            {tr(
              'Portraits are resized and cropped only — no AI-generated likeness. These are licensed editorial photos, not official F1 or team portraits. If an image fails to load, the original numbered helmet placeholder is shown.',
              '肖像仅做尺寸与裁切，未使用 AI 生成人像。当前为授权编辑照片，并非 F1 官方或车队定妆照。图片加载失败时显示原创编号头盔占位图。',
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}

function translateLimitation(text: string): string {
  const map: Record<string, string> = {
    'Car performance is controlled only through teammate comparison; car upgrades and team orders are not modelled.':
      '赛车性能仅通过队友对比控制；升级与车队指令未建模。',
    'Wet sample sizes are small (3 wet races in 2025) and wetSkill is low confidence.':
      '雨战样本较小（2025 年 3 场雨战），雨战能力置信度较低。',
    'Overtaking counts depend on position-feed resolution and cannot identify passes before the first timing update.':
      '超车统计依赖位置数据的分辨率，无法识别首次计时更新前的超越。',
    'Tyres, fuel loads, engine modes and traffic are not fully controlled; degradation slopes are descriptive.':
      '轮胎、燃油、引擎模式与交通状况未被完全控制；退化斜率仅作描述。',
    'Ratings are stable snapshots, not a live official rating, and must not be presented as F1 data.':
      '评级为稳定快照，并非实时官方评级，不得作为 F1 官方数据呈现。',
  }
  return map[text] ?? text
}

const METHOD_ZH: Record<string, string> = {
  scale: '0–100，按参加 2025 赛季正赛的 21 位车手归一化，越高越好。',
  qualifying:
    '逐站取 Q1/Q2/Q3 个人最快圈。赛季指标 = 70% 队友差距中位数 + 30% 全场差距；差距越小越好，再经稳健归一化（中位数/MAD）至 0–100。',
  racePace:
    '逐站取干地正赛干净圈的中位圈速（剔除第 1 圈、进站圈、安全车/VSC 圈、黄旗圈及超过正赛中位数 109% 的圈）。赛季指标 = 72% 队友差距中位数 + 28% 全场差距。',
  consistency:
    '单场比赛干地干净圈的中位绝对偏差除以该场中位圈速，再对至少有 8 个干净圈的干地比赛取平均。',
  wetSkill:
    '雨战干净圈相对全场最快的差距，减去车手自己的干地全场差距。差值为负表示雨战相对表现提升。每场至少需 8 个雨战圈。',
  tyreManagement:
    '干地阶段圈速随轮胎年龄的线性斜率（软/中/硬，至少 5 圈）。赛季评分融合 70% 队友斜率差与 30% 全场斜率，以部分控制赛车与燃油影响；退化越低越好。',
  overtaking:
    '统计赛道上的名次提升，剔除第 1 圈、进站窗口、安全车圈、多位置跳跃与退赛引发的变化。赛季评分融合每场超车数（45%）与按平均发车位前方车辆数归一化的超车率（55%），再做稳健归一化并对小样本向均值收缩。',
  normalization:
    '以中位数与中位绝对偏差做稳健 z 分数，按 82 ± 7.5 每 z 单位映射，截断至 58–99。小样本置信度低。',
}

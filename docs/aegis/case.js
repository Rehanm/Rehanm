// Fictional records. Times are UTC. No external data sources.
const records = {
  D1: '09:02 • Release 42 reduced the checkout connection pool from 40 to 4.',
  M2: '09:05 • Pool utilization reached 100%. Database CPU stayed at 31%.',
  M3: '09:07 • 84 of 1,200 checkout requests returned HTTP 503 in five minutes.',
  C4: 'CHG-42 • The deployment record has no attached reviewer decision.',
  P5: 'Internal rule CC-01 • A production release requires independent approval before deployment.',
  P6: 'Internal rule AV-02 • Keep errors under 1% in each five-minute window. Verify two consecutive healthy windows before closure.'
};

const readingNotes = {
  D1: 'The pool lost 90% of its capacity. Timing alone cannot establish the cause of the failures.',
  M2: 'A full pool can make requests wait even when database CPU usage is low. Check connection wait times.',
  M3: '84 divided by 1,200 gives a 7% request failure rate. Retries can make the number of affected customers smaller.',
  C4: 'Approval remains unverified. A missing attachment alone cannot prove that the reviewer skipped approval.',
  P5: 'Compare the independent decision timestamp with the release time. A later sign-off cannot establish prior approval.',
  P6: 'Exactly 1% fails the rule. A single healthy window is insufficient to close the incident.'
};

const topics = [
  [/audit|evidence|approval|control|compliance|grc|policy|review|governance/i,
    'Control review', ['C4','P5','D1'],
    'Approval is unverified. A missing attachment alone cannot prove approval was skipped. Request a timestamped independent decision predating 09:02. If unavailable, record an exception and investigate the release gate.'],
  [/fix|mitigat|recover|rollback|roll back|restore|close|remediat|action|next|resolve/i,
    'Recovery plan', ['D1','M2','P5','P6'],
    'Keep the incident open. Check database connection headroom and obtain independent approval for a controlled reversal. Canary the previous pool setting, watch saturation and verify two healthy five-minute windows. Attach the results to the change record.'],
  [/risk|impact|loss|customer|severity|slo|availability|error rate|business/i,
    'Business risk', ['M3','P6','C4'],
    'The error rate was 7%, seven times the 1% boundary. Customers may have abandoned checkout. Reconcile failed attempts against completed orders before estimating lost revenue. Missing approval evidence adds a separate governance risk.'],
  [/cause|why|diagnos|technical|devops|pool|503|fail|outage|deploy|database|rca|latency/i,
    'Working hypothesis', ['D1','M2','M3'],
    'Pool exhaustion is the leading hypothesis. Capacity fell 90% before the pool saturated and errors rose. Check connection wait times and per-instance traces before attributing causality to the release.'],
  [/summary|summari[sz]e|brief|overview|what happened|incident|timeline|report/i,
    'Incident brief', ['D1','M2','M3','C4','P5','P6'],
    'Checkout errors exceeded the availability target after a pool change. Approval evidence is incomplete. Investigate saturation and preserve the change history. No recovery measurements are available yet.']
];

function assess(question) {
  if (/^(?:compare\s+)?(?:m3\s+(?:and|vs\.?|with)\s+p6|p6\s+(?:and|vs\.?|with)\s+m3)[?.!]?$/i.test(question.trim())) {
    return {
      title:'Availability check',
      ids:['M3','P6'],
      text:'84 ÷ 1,200 = 7%. This five-minute window fails AV-02. At this volume, 12 failures would be exactly 1%, so at most 11 would pass. Keep the case open until two consecutive five-minute windows each have fewer than 1% failed requests.'
    };
  }
  const lookup = question.trim().match(/^(?:(?:show|explain|what is|what does)\s+)?(?:record\s+)?([a-z]\d+)(?:\s+(?:mean|say|show))?[?.!]?$/i);
  if (lookup) {
    const id = lookup[1].toUpperCase();
    if (!Object.hasOwn(records,id)) {
      return {title:'Unknown record', ids:[], text:'Choose a record from the evidence register. Try “Explain C4”.'};
    }
    return {title:'Record '+id, ids:[id], text:records[id]+' Interpretation — '+readingNotes[id]};
  }
  const hit = topics.find(([pattern])=>pattern.test(question));
  if (!hit) return {title:'Outside this case', ids:[], text:'I can only assess the checkout incident. Ask about the likely cause, business impact, approval evidence or recovery plan.'};
  const [,title,ids,text] = hit;
  return {title,ids,text,allowDraft:true};
}

function brief() {
  return ['# Aegis | INC-042 | Synthetic case',
    'Fixed demo analysis. Chat messages and local AI drafts are excluded. All times UTC.',
    ...topics.map(([,title,ids,text])=>
    '## '+title+'\n'+text+'\n\nSources: '+ids.join(', ')),
    '## Evidence',...Object.entries(records).map(([id,value])=>'- '+id+' — '+value)].join('\n\n');
}
if (typeof module !== 'undefined') module.exports={assess,records,brief};

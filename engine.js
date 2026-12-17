// Monetary values model a fictional rollout. Each case specifies its own horizon.
const Review = (() => {
  const money = n => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', {maximumFractionDigits: 0});
  const signed = n => (n > 1e-8 ? '+' : n < -1e-8 ? '−' : '') + Math.abs(n).toFixed(1);
  const pct = n => Number(n.toFixed(2)) + '%';
  const scenarios = [
    {
      id:'price', pr:241, topic:'Pricing', file:'pricing/impact.py',
      title:'Ship the new pricing model?',
      intro:'The team wants to roll out new prices to a million visitors. Revenue per visitor is the deciding metric.',
      metric:'+18%', unit:'revenue per visitor', bars:[['Control',50,'$50'],['New',59,'$59']],
      brief:'Each row is one randomly assigned visitor. Visitors who didn’t buy have a missing order ID and $0 revenue.',
      why:'Who disappeared from the denominator?',
      explain:'The filter drops nonbuyers. Average spend among buyers rose from $50 to $59, but conversion fell from 20% to 15%. Counting everyone, revenue fell from $10 to $8.85 per visitor.',
      change:'Keep every assigned visitor, including the zeros.',
      proof:'$1.15 less revenue × 1 million visitors. This is gross revenue, before costs.',
      parameter:'New price conversion rate', range:[5,30,15,.5], fmt:pct,
      model:x=>({value:signed(59*x/10-100)+'%', label:'Revenue lift vs. control', delta:(59*x/100-10)*1e6}),
      note:'Control stays at 20% conversion and $50 per order. New orders average $59.',
      result:'−11.5%', compare:'per visitor'
    },
    {
      id:'forecast', pr:248, topic:'Forecasting', file:'demand/next_day.py',
      title:'Replace the demand forecast?',
      intro:'Orders lock the night before each trading day. The existing forecast scores 90% on the same 100 days.',
      metric:'98%', unit:'forecast score (1 − WAPE)', bars:[['Current',90,'90%'],['New',98,'98%']],
      brief:'One row per day, indexed by date. Units are actual sales. The score subtracts total absolute error divided by total sales from 1.',
      why:'The forecast already saw the answer.',
      explain:'The smoothed value for Tuesday uses Tuesday’s actual sales. Shift the input by one day so the ordering system knows every input at decision time. On this alternating 89/111-unit series the score falls to 80%.',
      change:'Lag observations before smoothing. Test that changing today’s sales cannot change today’s forecast.',
      proof:'10 percentage points of extra absolute error × 2 million units × $4 assumed cost per error unit.',
      parameter:'Smoothing weight (alpha)', range:[.1,1,.9,.05], fmt:x=>x.toFixed(2),
      model:x=>{const w=.22/(2-x);return {value:pct(100*(1-w)), label:'Next-day score', delta:(.10-w)*2e6*4}},
      note:'Steady-state error on the alternating series is 0.22 / (2 − alpha). The current model has 10% error.',
      result:'80%', compare:'next-day score'
    },
    {
      id:'campaign', pr:253, topic:'Causal inference', file:'growth/campaign.py',
      title:'Expand the email campaign?',
      intro:'Marketing wants the total effect of sending an email on purchases. The campaign costs are already covered.',
      metric:'+4 pp', unit:'estimated conversion lift', bars:[['No email',10,'10%'],['Sent',14,'14%']],
      brief:'Sending was randomized. After assignment, the team recorded site engagement, then purchases. The chart compares users with no engagement.',
      why:'A downstream variable changes the question.',
      explain:'The regression holds engagement fixed even though the email can change it. Engagement rates are 70% in control and 40% in treatment. Overall purchases fall from 24% to 22%. The adjusted coefficient misses the total effect.',
      change:'Use randomized assignment alone for the unadjusted difference in purchase rates.',
      proof:'2 percentage points fewer purchases × 1 million recipients × $30 assumed contribution per purchase.',
      parameter:'Engagement among email recipients', range:[0,100,40,5], fmt:pct,
      model:x=>({value:signed(14+.2*x-24)+' pp',label:'Overall purchase lift',delta:(.14+.002*x-.24)*1e6*30}),
      note:'Hold control at 24%. For this sensitivity check, sent users buy at 34% if engaged and 14% otherwise.',
      result:'−2 pp',compare:'total effect'
    },
    {
      id:'delivery', pr:261, topic:'Unit economics', file:'checkout/delivery.py',
      title:'Offer express delivery?',
      intro:'A randomized trial compares delivery offers. Ship if average net contribution per assigned visitor improves.',
      metric:'+$0.16', unit:'net contribution per visitor', bars:[['Standard',2,'$2.00'],['Express',2.16,'$2.16']],
      brief:'Each visitor has one assignment and zero or more orders. All costs except the subsidy are already deducted from order margin.',
      why:'The accounting matches the decision.',
      explain:'This implementation is sound for the stated metric. It deducts the subsidy, totals orders by visitor, then includes nonbuyers at zero. Standard earns 10% × $20 = $2.00. Express earns 12% × $18 = $2.16.',
      change:'Keep the code. In production, also assess uncertainty and capacity before scaling.',
      proof:'$0.16 extra contribution × 1 million visitors. Blocking this valid change for the full period would forgo that gain.',
      parameter:'Express conversion rate', range:[5,20,12,.5], fmt:pct,
      model:x=>({value:(18*x/100-2<0?'−':'+')+'$'+Math.abs(18*x/100-2).toFixed(2), label:'Net lift per visitor',delta:(18*x/100-2)*1e6}),
      note:'Keep standard at $2 per visitor. Express earns $18 for each converting visitor.',
      result:'+$0.16',compare:'valid estimate'
    },
    {
      id:'recommend', pr:267, topic:'Recommendations', file:'ranking/top_pick.py',
      title:'Launch the new recommender?',
      intro:'The system ranks an item for each returning shopper before launch day. The current model hits 60% of first purchases.',
      metric:'92%', unit:'top-1 hit rate', bars:[['Current',60,'60%'],['New',92,'92%']],
      brief:'The log includes dates before and after launch, including one purchase per user on launch day. Each user has prior history.',
      why:'Future repeat purchases gave away the target.',
      explain:'Removing the launch rows still leaves later purchases in the training data. Those repeats reveal what people bought on launch day. Only 42 of 100 shoppers match when history stops before launch.',
      change:'Use only pre-launch events for every shopper, then replay the same cutoff in evaluation.',
      proof:'18 percentage points fewer hits × 500,000 recommendations × $5 assumed value per hit. This is a proxy, not measured sales.',
      parameter:'Value assigned to one hit', range:[1,12,5,.5], fmt:x=>'$'+x.toFixed(2),
      model:x=>({value:'−90,000',label:'Expected change in hits',delta:-.18*5e5*x}),
      note:'At 500,000 recommendations, compare the time-safe 42% hit rate with the existing 60%.',
      result:'42%',compare:'time-safe hit rate'
    },
    {
      id:'experiment', pr:275, topic:'Experimentation', file:'experiments/launch.py',
      title:'Fund the checkout redesign?',
      intro:'A positive result on any day can trigger a $250,000 rollout. The team promised a 5% false alarm rate across the whole experiment.',
      metric:'0.012', unit:'smallest one-sided p-value', bars:[['Best day',.012,'.012'],['Cutoff',.05,'.050']],
      brief:'The team ran 20 independent daily A/B tests on fresh visitors. Each test used the same preselected outcome and direction.',
      why:'Twenty chances to get lucky.',
      explain:'When all 20 null hypotheses are true and p-values are independent and uniform, the chance of at least one p-value below .05 is about 64%. Bonferroni adjusts the minimum to .24. This evidence alone does not justify launch.',
      change:'Correct for the 20 tests. For a single campaign effect, plan one pooled analysis before collecting data.',
      proof:'In this simulated null case the full $250,000 rollout spend is unrecovered. A nonsignificant result by itself cannot prove zero value.',
      parameter:'Number of independent tests', range:[1,50,20,1], fmt:x=>String(x),
      model:x=>({value:pct(100*(1-.95**x)),label:'False alarm probability',delta:-250000*(1-.95**x),exposure:true}),
      note:'This shows expected spend under the null using the uncorrected rule across repeated programs. The score uses the full spend for this one rollout.',
      result:'0.24',compare:'adjusted p-value'
    }
  ];

  function evaluate(c, approve, flagged) {
    const sound = c.line === null;
    const correct = approve === sound;
    const amount = c.id === 'experiment' ? 250000 : Math.abs(Math.round(c.model(c.range[2]).delta));
    return {id:c.id, approve, flagged, correct, pinpoint:!approve && !sound && flagged === c.line,
      cost:correct ? 0 : amount, avoided:correct && !sound ? amount : 0, gain:correct && sound ? amount : 0};
  }
  function totals(rows) {
    const tally = {correct:0, cost:0, avoided:0, gain:0, pinpoint:0};
    for (const row of rows) for (const k of Object.keys(tally)) tally[k] += Number(row[k]);
    return tally;
  }
  function join(data) {
    return scenarios.map((c,i) => {
      if (data[i]?.id !== c.id) throw new Error('Rebuild cases.js from cases.py');
      return {...c, ...data[i]};
    });
  }
  return {money,evaluate,totals,join};
})();
if (typeof module !== 'undefined') module.exports = Review;

# Model Formula Summary

## Clinical Score

The clinical linear predictor is calculated as:

```text
clinical_lp = -0.18
  + 0.55 * z(tumor_max_diameter_cm)
  + 0.03 * z(non_smooth_margin)
  + 0.15 * z(ctirads_4c)
  + 0.10 * z(multifocality)
  + 0.17 * z(rich_vascularity)
```

where:

```text
z(x) = (x - development_mean) / development_sd
clinical_probability = 1 / (1 + exp(-clinical_lp))
```

Clinical triage:

```text
clinical_probability < 0.33573567: low clinical-risk pathway
clinical_probability > 0.53753575: high clinical-risk pathway
otherwise: clinical uncertainty zone, radiomics triggered
```

## Radiomics Score

The radiomics score is calculated as:

```text
rad_score = -0.213078 + sum(feature_coefficient * z(feature_value))
```

The 14 feature coefficients, development means, and development SDs are stored in `model-config.js`.

Radiomics probability:

```text
radiomics_probability = 1 / (1 + exp(-(0.003768409676188254 + 1.020395554443972 * rad_score)))
```

## Fusion Model

The fusion model combines the clinical probability and rad_score:

```text
fusion_lp = 0.22686127426633723
  + 1.1877078315790999 * logit(clinical_probability)
  + 1.1239896594240792 * rad_score

fusion_probability = 1 / (1 + exp(-fusion_lp))
```

where:

```text
logit(p) = ln(p / (1 - p))
```

Risk tier display:

```text
final_probability < 0.22843783: low risk
0.22843783 <= final_probability < 0.68636479: intermediate risk
final_probability >= 0.68636479: high risk
```

## Clinical-First Output

The final browser output follows the clinical-first logic:

```text
If clinical_probability is below the lower cutoff:
  final_probability = clinical_probability

If clinical_probability is above the upper cutoff:
  final_probability = clinical_probability

If clinical_probability is in the uncertainty zone:
  final_probability = fusion_probability
```

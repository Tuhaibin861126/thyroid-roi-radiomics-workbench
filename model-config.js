window.MODEL_CONFIG = {
  appName: "B-Mode Ultrasound ROI Radiomics Workbench",
  version: "2026.06-demo",
  source: "Clinical-first B-mode ultrasound radiomics-on-demand manuscript package",
  clinicalModel: {
    intercept: -0.18,
    lowerCutoff: 0.33573567,
    upperCutoff: 0.53753575,
    variables: [
      {
        key: "tumor_max_diameter_cm",
        label: "Tumor maximum diameter",
        unit: "cm",
        type: "continuous",
        coefficient: 0.55,
        mean: 0.94,
        sd: 0.68
      },
      {
        key: "non_smooth_margin",
        label: "Non-smooth margin contour",
        type: "binary",
        coefficient: 0.03,
        mean: 0.76,
        sd: 0.43
      },
      {
        key: "ctirads_4c",
        label: "C-TIRADS 4C subclass",
        type: "binary",
        coefficient: 0.15,
        mean: 0.65,
        sd: 0.48
      },
      {
        key: "multifocality",
        label: "Multifocality",
        type: "binary",
        coefficient: 0.10,
        mean: 0.28,
        sd: 0.45
      },
      {
        key: "rich_vascularity",
        label: "Rich vascularity",
        type: "binary",
        coefficient: 0.17,
        mean: 0.05,
        sd: 0.23
      }
    ]
  },
  radiomicsModel: {
    intercept: -0.213078,
    probabilityIntercept: 0.003768409676188254,
    probabilitySlope: 1.020395554443972,
    features: [
      {
        key: "usBModeLogSigma05Mm3DglszmZoneEntropy",
        label: "LoG GLSZM Zone Entropy",
        coefficient: -0.084372,
        mean: 4.438555,
        sd: 1.068661
      },
      {
        key: "usBModeOriginalgldmDependenceEntropy",
        label: "Original GLDM Dependence Entropy",
        coefficient: -0.322862,
        mean: 6.810417,
        sd: 0.575504
      },
      {
        key: "usBModeLogSigma05Mm3DglcmSumEntropy",
        label: "LoG GLCM Sum Entropy",
        coefficient: -1.124413,
        mean: 1.833038,
        sd: 0.252121
      },
      {
        key: "usBModeWaveletHHHgldmSmallDependenceLowGrayLevelEmphasis",
        label: "Wavelet HHH GLDM SDLGL Emphasis",
        coefficient: 0.027992,
        mean: 0.004794,
        sd: 0.000890
      },
      {
        key: "usBModeWaveletHHHglrlmRunVariance",
        label: "Wavelet HHH GLRLM Run Variance",
        coefficient: 0.192805,
        mean: 1.592502,
        sd: 0.212890
      },
      {
        key: "usBModeWaveletHHHglszmSmallAreaEmphasis",
        label: "Wavelet HHH GLSZM Small Area Emphasis",
        coefficient: -0.230564,
        mean: 0.153787,
        sd: 0.198425
      },
      {
        key: "usBModeWaveletLHLfirstorderSkewness",
        label: "Wavelet LHL First-order Skewness",
        coefficient: -0.382138,
        mean: -0.289350,
        sd: 0.441512
      },
      {
        key: "usBModeWaveletHHLglszmSmallAreaLowGrayLevelEmphasis",
        label: "Wavelet HHL GLSZM SALGLE",
        coefficient: 0.299347,
        mean: 0.069690,
        sd: 0.075839
      },
      {
        key: "usBModeWaveletLLHfirstorderEntropy",
        label: "Wavelet LLH First-order Entropy",
        coefficient: -0.045424,
        mean: 1.732434,
        sd: 0.358290
      },
      {
        key: "usBModeWaveletLHHfirstorderMaximum",
        label: "Wavelet LHH First-order Maximum",
        coefficient: 0.096283,
        mean: 31.860176,
        sd: 19.076663
      },
      {
        key: "usBModeWaveletLHHglcmMaximumProbability",
        label: "Wavelet LHH GLCM Maximum Probability",
        coefficient: 0.176652,
        mean: 0.290851,
        sd: 0.014436
      },
      {
        key: "usBModeWaveletHLHglszmZoneEntropy",
        label: "Wavelet HLH GLSZM Zone Entropy",
        coefficient: 0.311943,
        mean: 2.554691,
        sd: 0.895641
      },
      {
        key: "usBModeLogSigma05Mm3DgldmDependenceEntropy",
        label: "LoG GLDM Dependence Entropy",
        coefficient: 1.205813,
        mean: 5.391266,
        sd: 0.205689
      },
      {
        key: "usBModeWaveletHLHglszmSmallAreaEmphasis",
        label: "Wavelet HLH GLSZM Small Area Emphasis",
        coefficient: -0.258124,
        mean: 0.399752,
        sd: 0.183566
      }
    ]
  },
  fusionModel: {
    intercept: 0.22686127426633723,
    clinicalLogitCoefficient: 1.1877078315790999,
    radScoreCoefficient: 1.1239896594240792,
    decisionThreshold: 0.45,
    lowTierCutoff: 0.22843783,
    highTierCutoff: 0.68636479
  }
};

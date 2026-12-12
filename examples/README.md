# FieldPick 예제 파일

브라우저에서 저장소의 `index.html`을 연 뒤 **기본값 복원 → CSV 불러오기**를 선택한다. 지름 기준은 10 µm, 변화 허용폭은 5%p다.

| 입력 파일 | 확인할 결과 |
|---|---|
| [mixed.csv](mixed.csv) | 재확인 순서는 E, B, D다. B의 위치만 재배치하면 군집형이 무작위형으로 바뀐다. |
| [control.csv](control.csv) | 모든 시야의 제외 효과가 0%p다. B는 표가 갈려 판정을 보류한다. |
| [invalid.csv](invalid.csv) | 2행의 좌표 오류를 표시하고 이전 결과를 유지한다. |

세 입력은 모두 합성 자료다. [expected-report.csv](expected-report.csv)는 혼합 시료를 기본값으로 분석한 **출력**이다. 앱의 **결과 CSV**로 저장한 표와 비교한다.

![혼합 시료 분석 화면](fieldpick.png)

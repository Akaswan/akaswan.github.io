// What each part does, from the card's netlist. No values: the design files are for the 24 V version of this card.
const cap = (n, role) => ['Capacitor', n, role], IN = 'Filters the battery input, after the fuse.', OUT = 'Smooths the output, after the inductor.'
export const PARTS = {
  U1: ['Buck controller', 'LM3150, U1', 'Switches the two MOSFETs on and off to hold the output voltage steady.'],
  Q1: ['High-side MOSFET', 'Q1', 'Connects the battery to the inductor for a short time in every cycle.'],
  Q2: ['Low-side MOSFET', 'Q2', 'Carries the inductor current while Q1 is off. The current limit is measured across it.'],
  L1: ['Inductor', 'L1', 'Turns the switched voltage from the MOSFETs into a steady current.'],
  J1: ['Input connector', 'J1', 'Battery voltage and ground.'], J2: ['Output connector', 'J2', '7 V and ground.'],
  F1: ['Input fuse', 'F1', 'Between the battery connector and the converter.'], F2: ['Output fuse', 'F2', 'Between the converter and the output connector.'],
  R1: ['On-time resistor', 'R1', 'Sets how long Q1 stays on in each cycle.'],
  R3: ['Feedback divider, upper', 'R3', 'With R4, scales the output down for the controller to measure. The pair sets the output voltage.'],
  R4: ['Feedback divider, lower', 'R4', 'With R3, scales the output down for the controller to measure. The pair sets the output voltage.'],
  C3: cap('C3', 'Bootstrap capacitor: supplies the voltage that turns on Q1.'), C7: cap('C7', 'Soft-start capacitor: sets how gently the output rises at power-up.'),
  C8: cap('C8', 'Sits across R3, passing quick output changes straight to the feedback pin.'), C9: cap('C9', 'Steadies the controller’s own internal supply, VCC.'),
}
for (const n of [1, 2, 10, 11, 12, 16, 17, 18, 19]) PARTS['C' + n] = cap('C' + n, IN)
for (const n of [4, 5, 6, 13, 14, 15, 20, 21, 22, 23]) PARTS['C' + n] = cap('C' + n, OUT)

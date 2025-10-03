"use client";
import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";

const B737VSDSimulator = () => {
  const [correctQNH, setCorrectQNH] = useState(1013);
  const [setQNH, setSetQNH] = useState(1023);

  // Flight parameters
  const fiAltitude = 4000;
  const runwayAltitude = 1000;
  const glideslopeAngle = 3;

  const heightLoss = fiAltitude - runwayAltitude;
  const descentRate = Math.tan((glideslopeAngle * Math.PI) / 180) * 6076;
  const approachDistance = heightLoss / descentRate;

  // Calculate altitude error
  // Higher QNH → terrain appears HIGHER on display (moves UP visually)
  // In SVG coordinates, UP means SMALLER y values
  // So we ADD to altitude values (which makes yScale produce smaller y coordinates)
  const qnhError = setQNH - correctQNH;
  const altitudeError = qnhError * 27; // Positive QNH = add to altitude = moves UP visually

  // Calculate runway start position (where glideslope should end)
  const runwayLength = 0.45; // NM
  const runwayStartDistance = approachDistance - runwayLength;

  // Recalculate approach distance to end at runway START
  const adjustedHeightLoss = fiAltitude - runwayAltitude;
  const adjustedApproachDistance = adjustedHeightLoss / descentRate;

  // Generate more realistic terrain
  const generateTerrain = () => {
    const points = [];
    const samples = 200;
    const startDistance = -0.7; // Start before the glideslope point

    for (let i = 0; i <= samples; i++) {
      const distance =
        startDistance + (i / samples) * (approachDistance - startDistance);
      const x = distance;

      // Base terrain with realistic features
      let y = runwayAltitude;

      // Different terrain zones
      if (distance < 2) {
        // Initial high terrain (hills)
        y =
          1400 +
          300 * Math.sin(distance * Math.PI * 0.8) +
          100 * Math.sin(distance * Math.PI * 3);
      } else if (distance < 4.5) {
        // Mid approach - critical peak zone
        const midProgress = (distance - 2) / 2.5;
        y =
          1800 +
          400 * Math.sin(midProgress * Math.PI) +
          80 * Math.sin(distance * Math.PI * 2);
      } else if (distance < 7) {
        // Descending terrain
        const descProgress = (distance - 4.5) / 2.5;
        y =
          1600 * (1 - descProgress * 0.5) +
          150 * Math.sin(distance * Math.PI * 1.5);
      } else {
        // Final approach - lower terrain leading to runway
        const finalProgress = (distance - 7) / (approachDistance - 7);
        y =
          1200 * (1 - finalProgress * 0.7) +
          50 * Math.sin(distance * Math.PI * 2);
      }

      // Add some noise for realism
      y +=
        20 * Math.sin(distance * Math.PI * 7) +
        15 * Math.cos(distance * Math.PI * 11);

      points.push({ x, y: Math.max(y, runwayAltitude - 50) });
    }

    return points;
  };

  const generateGlideslope = () => {
    const points = [];
    const runwayLength = 0.45; // NM

    const segments = 50;
    for (let i = 0; i <= segments; i++) {
      const progress = i / segments;
      // Glideslope ends at the START of runway symbol
      const distance = progress * (approachDistance - runwayLength);
      const altitude = fiAltitude - distance * descentRate;

      points.push({ x: distance, y: altitude });
    }

    return points;
  };

  const terrain = generateTerrain();
  const glideslopePath = generateGlideslope();

  // VSD Component
  const VSDDisplay = ({ title, showError, qnhValue }) => {
    const width = 800;
    const height = 400;
    const margin = { top: 60, right: 60, bottom: 60, left: 80 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const startDistance = -0.7; // X axis starts at -0.7 NM

    const currentError = showError ? altitudeError : 0;

    const xScale = (val) =>
      margin.left +
      ((val - startDistance) / (approachDistance - startDistance)) * plotWidth;
    const yScale = (val) => {
      const maxAlt = 4700; // Changed from 5000
      return margin.top + plotHeight - (val / maxAlt) * plotHeight;
    };

    const pathToString = (points, verticalShift = 0) => {
      return points
        .map(
          (p, i) =>
            `${i === 0 ? "M" : "L"} ${xScale(p.x)} ${yScale(
              p.y + verticalShift
            )}`
        )
        .join(" ");
    };

    const terrainPath = pathToString(terrain, currentError);
    const aircraftAngle = glideslopeAngle;

    // Find terrain height at specific distance for vertical green lines
    const getTerrainHeightAt = (distance) => {
      // Map distance to terrain array index
      // Terrain starts at -0.7, goes to approachDistance
      const terrainRange = approachDistance - startDistance;
      const normalizedDist = (distance - startDistance) / terrainRange;
      const index = Math.floor(normalizedDist * terrain.length);

      if (index >= 0 && index < terrain.length) {
        return terrain[index].y + currentError;
      }
      return 0;
    };

    return (
      <div className="bg-black rounded-lg p-3">
        <div className="mb-2 flex justify-between items-center px-2">
          <h3 className="text-lg font-bold text-white">{title}</h3>
          <div className="text-white font-mono text-lg">
            QNH: {qnhValue} hPa
          </div>
        </div>
        <svg width={width} height={height}>
          {/* Background - pure black */}
          <rect width={width} height={height} fill="#000000" />

          {/* Grey background for scales */}
          {/* Left scale background */}
          <rect
            x="0"
            y={margin.top}
            width={margin.left}
            height={plotHeight}
            fill="#404040"
          />
          {/* Bottom scale background */}
          <rect
            x={margin.left}
            y={height - margin.bottom}
            width={plotWidth}
            height={margin.bottom}
            fill="#404040"
          />

          {/* VSD plot area - black */}
          <rect
            x={margin.left}
            y={margin.top}
            width={plotWidth}
            height={plotHeight}
            fill="#000000"
          />

          {/* Altitude reference lines with tick marks */}
          {/* Small ticks every 500 ft, but stop at 4500 */}
          {Array.from({ length: 10 }, (_, i) => i * 500).map((alt) => {
            const isMajor = alt % 1000 === 0;
            return (
              <g key={`tick-${alt}`}>
                <line
                  x1={margin.left - (isMajor ? 15 : 8)}
                  y1={yScale(alt)}
                  x2={margin.left}
                  y2={yScale(alt)}
                  stroke="#ffffff"
                  strokeWidth={isMajor ? "2" : "1"}
                />
                {isMajor && (
                  <text
                    x={margin.left - 20}
                    y={yScale(alt) + 5}
                    fill="#ffffff"
                    fontSize="14"
                    textAnchor="end"
                    fontFamily="Futura, Arial, sans-serif"
                  >
                    {alt}
                  </text>
                )}
              </g>
            );
          })}

          {/* 4000 ft label in magenta at top */}
          <text
            x={margin.left - 20}
            y={margin.top - 10}
            fill="#ff00ff"
            fontSize="16"
            textAnchor="end"
            fontFamily="Futura, Arial, sans-serif"
            fontWeight="bold"
          >
            4000
          </text>

          {/* Distance markers - start from 0 */}
          {Array.from(
            { length: Math.ceil(approachDistance) + 1 },
            (_, i) => i
          ).map((dist) => (
            <g key={dist}>
              <text
                x={xScale(dist)}
                y={height - margin.bottom + 20}
                fill="#ffffff"
                fontSize="14"
                textAnchor="middle"
                fontFamily="Futura, Arial, sans-serif"
              >
                {dist}
              </text>
            </g>
          ))}

          {/* Green vertical lines every 0.5 NM from ground to terrain */}
          {Array.from(
            { length: Math.floor(approachDistance * 2) + 2 },
            (_, i) => i * 0.5
          ).map((dist) => {
            const terrainHeight = getTerrainHeightAt(dist);
            return (
              <line
                key={`vline-${dist}`}
                x1={xScale(dist)}
                y1={yScale(0)}
                x2={xScale(dist)}
                y2={yScale(terrainHeight)}
                stroke="#00ff00"
                strokeWidth="1"
              />
            );
          })}

          {/* Magenta horizontal dashed line at 4000 ft */}
          <line
            x1={xScale(startDistance)}
            y1={yScale(4000)}
            x2={xScale(approachDistance)}
            y2={yScale(4000)}
            stroke="#ff00ff"
            strokeWidth="2"
            strokeDasharray="8,4"
          />

          {/* Green horizontal dashed line at 2700 ft */}
          <line
            x1={xScale(startDistance)}
            y1={yScale(2700)}
            x2={xScale(approachDistance)}
            y2={yScale(2700)}
            stroke="#00ff00"
            strokeWidth="2"
            strokeDasharray="8,4"
          />

          {/* FF18 marker — vertical magenta dashed line that stops at terrain height at x=0 */}
          <g>
            {(() => {
              // terrainHeightAtFI používá existující getTerrainHeightAt(distance)
              const terrainHeightAtFI = getTerrainHeightAt(0); // vrací terrain y + currentError nebo 0
              // pokud není data, fallback na původní top position (margin.top - 20)
              const yTerrain = terrainHeightAtFI
                ? yScale(terrainHeightAtFI)
                : margin.top - 20;

              return (
                <line
                  x1={xScale(0)}
                  y1={yScale(fiAltitude + 800)}
                  x2={xScale(0)}
                  y2={yTerrain}
                  stroke="#ff00ff"
                  strokeWidth="2"
                  strokeDasharray="5,5"
                />
              );
            })()}

            {/* Labely FF18 (ponechány na stejném místě jako dříve) */}
            <text
              x={xScale(0)}
              y={margin.top - 25}
              fill="#ff00ff"
              fontSize="16"
              textAnchor="middle"
              fontFamily="Futura, Arial, sans-serif"
              fontWeight="bold"
            >
              FF18
            </text>
            <text
              x={xScale(0)}
              y={margin.top - 5}
              fill="#ff00ff"
              fontSize="14"
              textAnchor="middle"
              fontFamily="Futura, Arial, sans-serif"
            >
              {fiAltitude}
            </text>
          </g>

          {/* RW18 marker - pointing to START of runway */}
          <g>
            <line
              x1={xScale(approachDistance - 0.45)}
              y1={yScale(runwayAltitude)}
              x2={xScale(approachDistance - 0.45)}
              y2={margin.top - 20}
              stroke="#ffffff"
              strokeWidth="2"
              strokeDasharray="5,5"
            />
            <text
              x={xScale(approachDistance - 0.45)}
              y={margin.top - 25}
              fill="#ffffff"
              fontSize="16"
              textAnchor="middle"
              fontFamily="Futura, Arial, sans-serif"
              fontWeight="bold"
            >
              RW18
            </text>
            <text
              x={xScale(approachDistance - 0.45)}
              y={margin.top - 5}
              fill="#ffffff"
              fontSize="14"
              textAnchor="middle"
              fontFamily="Futura, Arial, sans-serif"
            >
              {runwayAltitude}
            </text>
          </g>

          {/* Terrain - transparent fill, solid green border */}
          <path
            d={terrainPath}
            fill="none"
            stroke="#00ff00"
            strokeWidth="2.5"
          />

          {/* Runway symbol - STATIC, does not move with terrain */}
          <line
            x1={xScale(approachDistance - 0.45)}
            y1={yScale(runwayAltitude)}
            x2={xScale(approachDistance)}
            y2={yScale(runwayAltitude)}
            stroke="#ffffff"
            strokeWidth="6"
          />

          {/* Glideslope - STATIC, always the same, ends at START of runway */}
          <path
            d={pathToString(glideslopePath, 0)}
            fill="none"
            stroke="#ff00ff"
            strokeWidth="2.5"
          />

          {/* Aircraft symbol - white triangle with 90° angle at bottom left */}
          <g
            transform={`translate(${xScale(-0.5)}, ${yScale(
              fiAltitude + 150
            )}) `}
          >
            <polygon
              points="30,10 0,0, 0,10"
              stroke="#ffffff"
              strokeWidth="2"
            />
          </g>
          {/*Ukazatel minim */}
          <polygon
            points={`
        ${margin.left - 10},${yScale(2700) - 6} 
        ${margin.left - 10},${yScale(2700) + 6} 
        ${margin.left - 1},${yScale(2700)}
    `}
            stroke="#00ff00"
            strokeWidth="2"
            fill="#404040"
          />
          <rect
            x={margin.left - 10}
            y={yScale(4000) - 10}
            width={12}
            height={20}
            stroke="#ff00ff"
            strokeWidth="2"
            fill="#404040"
          />
        </svg>
      </div>
    );
  };

  return (
    <div className="w-full min-h-screen bg-gray-900 text-white p-4">
      {/* Header and Controls */}
      <div className="mb-4">
        <h1 className="text-2xl font-bold mb-4">
          Boeing 737 Vertical Situation Display - QNH Blunder Simulator
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
          {/* Controls */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="font-bold mb-3">QNH Settings</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm mb-1 text-green-400">
                  Correct QNH (hPa)
                </label>
                <input
                  type="number"
                  value={correctQNH}
                  onChange={(e) => setCorrectQNH(Number(e.target.value))}
                  className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-lg font-mono"
                  min="950"
                  max="1050"
                />
              </div>
              <div>
                <label className="block text-sm mb-1 text-cyan-400">
                  Set QNH (hPa)
                </label>
                <input
                  type="number"
                  value={setQNH}
                  onChange={(e) => setSetQNH(Number(e.target.value))}
                  className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-lg font-mono"
                  min="950"
                  max="1050"
                />
              </div>
            </div>
          </div>

          {/* Flight Data */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="font-bold mb-3">Flight Parameters</h3>
            <div className="text-sm space-y-1">
              <p>
                <span className="text-gray-400">FF18 Altitude:</span>{" "}
                {fiAltitude} ft
              </p>
              <p>
                <span className="text-gray-400">Runway Altitude:</span>{" "}
                {runwayAltitude} ft
              </p>
              <p>
                <span className="text-gray-400">Glideslope:</span>{" "}
                {glideslopeAngle}°
              </p>
              <p>
                <span className="text-gray-400">Distance:</span>{" "}
                {approachDistance.toFixed(1)} NM
              </p>
            </div>
          </div>

          {/* Error Alert */}
          <div className="bg-gray-800 rounded-lg p-4">
            <h3 className="font-bold mb-3">QNH Error Analysis</h3>
            {Math.abs(qnhError) > 0 ? (
              <div
                className={`${
                  qnhError > 0
                    ? "bg-red-900/50 border-red-600"
                    : "bg-yellow-900/50 border-yellow-600"
                } border rounded p-3`}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle size={20} className="flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-bold">QNH BLUNDER</p>
                    <p>
                      Error: {qnhError > 0 ? "+" : ""}
                      {qnhError} hPa
                    </p>
                    <p>
                      Alt Error: {altitudeError > 0 ? "+" : ""}
                      {altitudeError.toFixed(0)} ft
                    </p>
                    <p className="text-xs mt-2 leading-relaxed">
                      {qnhError > 0 ? (
                        <>
                          <span className="font-bold text-yellow-400">
                            ⚠️ QNH TOO HIGH
                          </span>{" "}
                          – Terrain appears{" "}
                          <span className="font-bold">HIGHER</span> <br />
                          <span className="text-red-400 font-bold">
                            TRUE ALTITUDE LOWER than indicated!
                          </span>
                          <br />
                          <span className="text-white font-bold">
                            RWY Symbol appears BELOW the terrain!
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="font-bold text-yellow-400">
                            ⚠️ QNH TOO LOW
                          </span>{" "}
                          – Terrain appears{" "}
                          <span className="font-bold">LOWER</span> <br />
                          <span className="text-green-400 font-bold">
                            TRUE ALTITUDE HIGHER than indicated!
                          </span>
                          <br />
                          <span className="text-white font-bold">
                            RWY Symbol appears ABOVE the terrain!
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-green-900/50 border border-green-600 rounded p-3 text-sm">
                <p className="font-bold text-green-400">✓ Correct QNH Set</p>
                <p className="text-xs mt-1">No altitude error</p>
              </div>
            )}
          </div>
        </div>

        {/* Legend */}
        <div className="bg-gray-800 rounded-lg p-4 mb-4">
          <div className="flex flex-wrap gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-0.5"
                style={{ backgroundColor: "#ff00ff" }}
              ></div>
              <span>Glideslope</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-0.5 bg-green-500"></div>
              <span>Terrain</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-1 bg-white"></div>
              <span>Runway</span>
            </div>
            <div className="flex items-center gap-2">
              <svg width="20" height="20" viewBox="0 0 30 15">
                <polygon
                  points="30,10 0,0 0,10"
                  stroke="#ffffff"
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
              <span>Aircraft</span>
            </div>
            {/* NEW: Selected Altitude (magenta dashed) */}
            <div className="flex items-center gap-2">
              <div
                className="w-8 border-t-2 border-dashed"
                style={{ borderColor: "#ff00ff" }}
              ></div>
              <span>Selected Altitude</span>
            </div>
            {/* NEW: Minimums (green dashed) */}
            <div className="flex items-center gap-2">
              <div className="w-8 border-t-2 border-green-500 border-dashed"></div>
              <span>Minimums</span>
            </div>
            <div className="ml-auto text-xs text-gray-400">
              <span className="font-bold">Remember:</span> 1 hPa ≈ 27 ft | QNH
              HIGH → Terrain appears HIGH
            </div>
          </div>
        </div>
      </div>

      {/* VSD Displays */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="scale-75 max-w-[80%]">
          <VSDDisplay
            title="CORRECT QNH - Normal Approach"
            showError={false}
            qnhValue={correctQNH}
          />
        </div>{" "}
        <div className="scale-75 max-w-[80%]">
          <VSDDisplay
            title="INCORRECT QNH - Terrain Appears Higher"
            showError={true}
            qnhValue={setQNH}
          />
        </div>
      </div>
    </div>
  );
};

export default B737VSDSimulator;

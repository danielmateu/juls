import { ImageResponse } from 'next/og'

export const JULS_OG_ALT = 'Juls — Álbum familiar cálido y privado'
export const JULS_OG_SIZE = {
  width: 1200,
  height: 630,
}

export function renderJulsOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '56px 64px',
          backgroundColor: '#FAF6F0',
          backgroundImage: 'linear-gradient(135deg, #FAF6F0 0%, #F5EAE0 100%)',
          fontFamily: 'Georgia, serif',
          color: '#2D2620',
          position: 'relative',
        }}
      >
        {/* Subtle outer frame */}
        <div
          style={{
            position: 'absolute',
            top: 20,
            right: 20,
            bottom: 20,
            left: 20,
            borderRadius: 28,
            border: '2px solid #E6DACB',
            display: 'flex',
          }}
        />

        {/* Left column: brand + headline + feature pills */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: 620,
            height: 490,
          }}
        >
          {/* Brand header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                backgroundColor: '#FFFDF9',
                border: '2px solid #E6DACB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 20px -10px rgba(72, 48, 28, 0.25)',
              }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="#C46D4E">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div
                style={{
                  fontSize: 36,
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: '#2D2620',
                  display: 'flex',
                }}
              >
                Juls
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontFamily: 'sans-serif',
                  fontWeight: 600,
                  color: '#C46D4E',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  display: 'flex',
                }}
              >
                Álbum familiar privado
              </div>
            </div>
          </div>

          {/* Main copy */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                fontSize: 54,
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: '-0.025em',
                color: '#2D2620',
                display: 'flex',
              }}
            >
              Donde los recuerdos no se pierden.
            </div>
            <div
              style={{
                fontSize: 22,
                lineHeight: 1.45,
                fontFamily: 'sans-serif',
                color: '#685D53',
                display: 'flex',
              }}
            >
              Fotos analógicas, la voz de los abuelos, frases de los peques y cápsulas del tiempo,
              solo para vuestra familia.
            </div>
          </div>

          {/* Feature pills */}
          <div style={{ display: 'flex', gap: 10 }}>
            {['Fotos', 'Notas de voz', 'Cápsulas', 'Frasero'].map((item) => (
              <div
                key={item}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '8px 18px',
                  borderRadius: 999,
                  backgroundColor: '#FFFDF9',
                  border: '1.5px solid #E6DACB',
                  fontFamily: 'sans-serif',
                  fontSize: 16,
                  fontWeight: 600,
                  color: '#685D53',
                }}
              >
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* Right column: Cozy Polaroid + Voice note collage */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: 410,
            height: 490,
            position: 'relative',
          }}
        >
          {/* Main Polaroid card */}
          <div
            style={{
              width: 360,
              backgroundColor: '#FFFDF9',
              borderRadius: 22,
              border: '1.5px solid #E6DACB',
              padding: '18px 18px 26px 18px',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 24px 48px -20px rgba(56, 36, 18, 0.28)',
              transform: 'rotate(-2deg)',
            }}
          >
            {/* Warm analog photo illustration */}
            <div
              style={{
                width: '100%',
                height: 240,
                borderRadius: 14,
                backgroundImage:
                  'linear-gradient(135deg, #F5E2C8 0%, #E7B98A 55%, #C46D4E 100%)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: 16,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {/* Soft sun */}
              <div
                style={{
                  position: 'absolute',
                  right: 26,
                  top: 22,
                  width: 72,
                  height: 72,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255, 232, 180, 0.9)',
                  display: 'flex',
                }}
              />
              {/* Soft hills */}
              <div
                style={{
                  position: 'absolute',
                  left: -20,
                  right: -20,
                  bottom: -18,
                  height: 92,
                  borderTopLeftRadius: 180,
                  borderTopRightRadius: 180,
                  backgroundColor: 'rgba(109, 130, 102, 0.85)',
                  display: 'flex',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '6px 14px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(255, 253, 249, 0.88)',
                  fontFamily: 'sans-serif',
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#2D2620',
                  alignSelf: 'flex-start',
                }}
              >
                Polaroid &apos;94
              </div>
              <div
                style={{
                  fontFamily: 'sans-serif',
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#FFFDF9',
                  display: 'flex',
                }}
              >
                Recuerdos en familia
              </div>
            </div>

            {/* Caption */}
            <div
              style={{
                marginTop: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div
                style={{
                  fontSize: 22,
                  fontStyle: 'italic',
                  fontWeight: 600,
                  color: '#2D2620',
                  display: 'flex',
                }}
              >
                Tarde de otoño en casa
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontFamily: 'sans-serif',
                  color: '#8F8377',
                  display: 'flex',
                }}
              >
                Guardado en privado para toda la familia
              </div>
            </div>
          </div>

          {/* Floating voice note chip */}
          <div
            style={{
              marginTop: -22,
              marginLeft: 48,
              width: 300,
              backgroundColor: '#FFFDF9',
              borderRadius: 18,
              border: '1.5px solid #D4C3AF',
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              boxShadow: '0 16px 32px -14px rgba(56, 36, 18, 0.25)',
              transform: 'rotate(2deg)',
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                backgroundColor: '#C46D4E',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#FFFDF9">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                flex: 1,
                height: 28,
              }}
            >
              {[38, 72, 95, 52, 84, 48, 92, 60, 44, 78, 56, 86, 46, 62].map((h, i) => (
                <div
                  key={i}
                  style={{
                    width: 6,
                    height: Math.round((h / 100) * 26),
                    borderRadius: 999,
                    backgroundColor: i < 7 ? '#C46D4E' : '#E6DACB',
                    display: 'flex',
                  }}
                />
              ))}
            </div>
            <div
              style={{
                fontFamily: 'sans-serif',
                fontSize: 13,
                fontWeight: 600,
                color: '#685D53',
                display: 'flex',
              }}
            >
              0:42
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...JULS_OG_SIZE,
    },
  )
}

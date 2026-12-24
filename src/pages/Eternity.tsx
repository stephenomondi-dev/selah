import React, { useState } from 'react'
import { useApp } from '../context/AppContext'
import { ChevronDown, ChevronUp, CheckCircle, Circle } from 'lucide-react'

interface TimelineStage {
  id: string
  title: string
  scripture: string
  verses: string[]
  summary: string
  keyTakeaways: string[]
}

const timelineStages: TimelineStage[] = [
  {
    id: 'satan-banishment',
    title: 'The Signs & Satan\'s Banishment',
    scripture: 'Revelation 12',
    verses: [
      'And war broke out in heaven: Michael and his angels fought with the dragon; and the dragon and his angels fought.',
      'So the great dragon was cast out, that serpent of old, called the Devil and Satan, who deceives the whole world.',
      'Woe to the inhabitants of the earth and the sea! For the devil has come down to you, having great wrath.',
    ],
    summary: 'Satan was cast out of Heaven due to pride and rebellion. He can no longer reach God\'s Throne, so he focuses entirely on deceiving humanity on Earth. Understanding this helps us recognize that temptation comes from an external enemy, not from within ourselves.',
    keyTakeaways: [
      'Satan\'s anger is because he knows his time is short',
      'Our battle is not against flesh and blood, but spiritual forces',
      'God\'s power is infinitely greater than Satan\'s',
    ],
  },
  {
    id: 'investigative-judgment',
    title: 'The Heavenly Courtroom & Investigative Judgment',
    scripture: 'Daniel 7:9–14',
    verses: [
      'I watched till thrones were put in place, and the Ancient of Days was seated; His garment was white as snow.',
      'A fiery stream issued and came forth from before Him. A thousand thousands ministered to Him.',
      'The court was seated, and the books were opened.',
      'One like the Son of Man came with the clouds of heaven and was presented before the Ancient of Days.',
    ],
    summary: 'The Ancient of Days sits on His flaming Throne in the heavenly courtroom. The Books of Heaven are opened: the Book of Life, the Book of Remembrance, and the Record of Sins. Jesus intercedes as our Advocate before the Father, presenting His blood on our behalf.',
    keyTakeaways: [
      'The judgment is good news for those in Christ—our Advocate is Jesus',
      'God keeps perfect records—every deed and thought is known',
      'The judgment reveals God\'s justice and mercy',
    ],
  },
  {
    id: 'second-coming',
    title: 'The Second Coming & Resurrection',
    scripture: '1 Thessalonians 4:16; 1 Corinthians 15',
    verses: [
      'For the Lord Himself will descend from heaven with a shout, with the voice of an archangel, and with the trumpet of God.',
      'And the dead in Christ will rise first.',
      'Then we who are alive and remain shall be caught up together with them in the clouds to meet the Lord in the air.',
      'This corruptible must put on incorruption, and this mortal must put on immortality.',
    ],
    summary: 'At the trumpet blast, the dead in Christ rise first, receiving imperishable, glorified bodies. Then the living believers are transformed and caught up together to meet the Lord in the air. All ascend to Heaven to be with Jesus forever.',
    keyTakeaways: [
      'The resurrection is physical and literal—bodies transformed',
      'We will meet loved ones who died in Christ',
      'The Second Coming is visible, audible, and glorious',
    ],
  },
  {
    id: 'millennium',
    title: 'The Millennium & Final Executive Judgment',
    scripture: 'Revelation 20; Malachi 4:1–3',
    verses: [
      'And they lived and reigned with Christ for a thousand years.',
      'The rest of the dead did not live again until the thousand years were finished.',
      'Fire came down from God out of heaven and devoured them.',
      'For behold, the day is coming that shall burn as an oven.',
      'You shall trample the wicked, for they shall be ashes under the soles of your feet.',
    ],
    summary: 'During the 1,000 years in Heaven, the saints review God\'s justice with Christ. The wicked remain dead on Earth. At the end, the Holy City descends, the wicked are resurrected for the final executive judgment, and the Lake of Fire consumes evil completely. Death is ended forever.',
    keyTakeaways: [
      'Evil will be completely eradicated—no eternal suffering',
      'All questions about God\'s justice will be answered',
      'The universe will be eternally secure from sin',
    ],
  },
  {
    id: 'new-earth',
    title: 'The New Heaven & New Earth',
    scripture: 'Revelation 21–22',
    verses: [
      'Now I saw a new heaven and a new earth, for the first heaven and the first earth had passed away.',
      'And I, John, saw the holy city, New Jerusalem, coming down out of heaven from God.',
      'Behold, the tabernacle of God is with men, and He will dwell with them.',
      'God will wipe away every tear from their eyes; there shall be no more death, sorrow, crying, or pain.',
      'The throne of God and of the Lamb shall be in it, and His servants shall serve Him.',
    ],
    summary: 'Heaven descends to a renewed, perfected Earth. God dwells directly with humanity—no temple needed, for He is the temple. Loved ones are reunited. Eternal growth in joy, knowledge, and relationship with God and each other continues forever.',
    keyTakeaways: [
      'Earth itself is renewed—not discarded',
      'We will have ongoing growth and discovery',
      'Every relationship will be healed and perfected',
    ],
  },
]

const Eternity: React.FC = () => {
  const { theme, eternityProgress, toggleEternityProgress } = useApp()
  const [expandedStage, setExpandedStage] = useState<string | null>(null)

  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'
  const timelineColor = theme === 'night' ? 'bg-night-gold' : 'bg-day-gold'

  const studiedCount = eternityProgress.length
  const totalCount = timelineStages.length

  const toggleStage = (stageId: string) => {
    if (expandedStage === stageId) {
      setExpandedStage(null)
    } else {
      setExpandedStage(stageId)
    }
  }

  return (
    <div className="p-4 space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold">Eternity</h1>
        <p className={`text-sm ${mutedColor}`}>Judgment and prophecy</p>
      </div>

      <div className={`${bgColor} rounded-xl p-4 border ${borderColor}`}>
        <div className="flex items-center justify-between">
          <div>
            <span className={`text-2xl font-semibold ${goldColor}`}>{studiedCount}/{totalCount}</span>
            <p className={`text-xs ${mutedColor}`}>Stages Studied</p>
          </div>
          <div className="flex gap-1">
            {timelineStages.map((stage) => (
              <div
                key={stage.id}
                className={`w-2 h-2 rounded-full ${
                  eternityProgress.includes(stage.id) ? timelineColor : 'bg-current opacity-20'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {timelineStages.map((stage, index) => {
          const isExpanded = expandedStage === stage.id
          const isStudied = eternityProgress.includes(stage.id)
          const isLast = index === timelineStages.length - 1

          return (
            <div key={stage.id} className="relative">
              <div className="absolute left-4 top-0 bottom-0 w-0.5">
                {!isLast && <div className={`h-full ${timelineColor} opacity-30`} />}
              </div>

              <div className="relative pl-10">
                <div
                  className={`absolute left-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    isStudied ? timelineColor : 'bg-current opacity-20'
                  }`}
                >
                  {isStudied ? (
                    <CheckCircle size={16} className="text-white" />
                  ) : (
                    <Circle size={16} className="text-white" />
                  )}
                </div>

                <div
                  className={`${bgColor} rounded-xl border ${borderColor} overflow-hidden`}
                >
                  <button
                    onClick={() => toggleStage(stage.id)}
                    className="w-full p-4 flex items-center justify-between text-left"
                  >
                    <div className="flex-1 pr-4">
                      <h3 className={`font-display text-lg font-semibold ${goldColor}`}>
                        {stage.title}
                      </h3>
                      <p className={`text-xs ${mutedColor}`}>{stage.scripture}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleEternityProgress(stage.id)
                        }}
                        className={`p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10`}
                      >
                        {isStudied ? (
                          <CheckCircle size={18} className={timelineColor} />
                        ) : (
                          <Circle size={18} className={mutedColor} />
                        )}
                      </button>
                      {isExpanded ? (
                        <ChevronUp size={20} className={mutedColor} />
                      ) : (
                        <ChevronDown size={20} className={mutedColor} />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="p-4 pt-0 border-t ${borderColor}">
                      <div className="space-y-4 mt-4">
                        <div>
                          <p className={`text-xs font-medium mb-2 ${mutedColor} uppercase tracking-wide`}>Scripture</p>
                          {stage.verses.map((verse, idx) => (
                            <p key={idx} className="text-sm italic font-display mb-2">
                              {verse}
                            </p>
                          ))}
                        </div>

                        <div>
                          <p className={`text-xs font-medium mb-2 ${mutedColor} uppercase tracking-wide`}>Summary</p>
                          <p className="text-sm">{stage.summary}</p>
                        </div>

                        <div className={`${inputBg} rounded-lg p-3 border ${borderColor}`}>
                          <p className={`text-xs font-medium mb-2 ${goldColor} uppercase tracking-wide`}>Key Takeaways for Today</p>
                          <ul className="space-y-1">
                            {stage.keyTakeaways.map((takeaway, idx) => (
                              <li key={idx} className="text-sm flex items-start gap-2">
                                <span className={goldColor}>•</span>
                                <span>{takeaway}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default Eternity

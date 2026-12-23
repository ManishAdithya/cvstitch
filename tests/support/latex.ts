/** Made-up resumes in the layouts most LaTeX templates use. */
export const COMMON_TEMPLATE = String.raw`\documentclass[letterpaper,11pt]{article}
\usepackage[hidelinks]{hyperref}
\input{glyphtounicode}
\titleformat{\section}{\vspace{-4pt}\scshape\raggedright\large}{}{0em}{}[\color{black}\titlerule \vspace{-5pt}]
\newcommand{\resumeItem}[1]{\item\small{{#1 \vspace{-2pt}}}}
\newcommand{\resumeSubheading}[4]{
  \vspace{-2pt}\item
    \begin{tabular*}{0.97\textwidth}[t]{l@{\extracolsep{\fill}}r}
      \textbf{#1} & #2 \\
      \textit{\small#3} & \textit{\small #4} \\
    \end{tabular*}\vspace{-7pt}
}
\newcommand{\resumeProjectHeading}[2]{
    \item
    \begin{tabular*}{0.97\textwidth}{l@{\extracolsep{\fill}}r}
      \small#1 & #2 \\
    \end{tabular*}\vspace{-7pt}
}
\renewcommand\labelitemii{$\vcenter{\hbox{\tiny$\bullet$}}$}
\newcommand{\resumeSubHeadingListStart}{\begin{itemize}[leftmargin=0.15in, label={}]}
\newcommand{\resumeSubHeadingListEnd}{\end{itemize}}
\newcommand{\resumeItemListStart}{\begin{itemize}}
\newcommand{\resumeItemListEnd}{\end{itemize}\vspace{-5pt}}
\begin{document}
\begin{center}
    \textbf{\Huge \scshape Ravi Testname} \\ \vspace{1pt}
    \small +91 55501 00000 $|$ \href{mailto:ravi@example.com}{\underline{ravi@example.com}} $|$
    \href{https://linkedin.com/in/example-ravi}{\underline{LinkedIn}} $|$
    \href{https://github.com/example-ravi}{\faGithub\ \underline{example-ravi}}
\end{center}
% \section{Hidden}
\section{Education}
  \resumeSubHeadingListStart
    \resumeSubheading
      {Sample Institute of Technology}{Pune, India}
      {B.Tech in Computer Science}{Aug. 2016 -- May 2020}
  \resumeSubHeadingListEnd
\section{Experience}
  \resumeSubHeadingListStart
    \resumeSubheading
      {Backend Developer}{June 2020 -- Present}
      {Sample Payments}{Pune, India}
      \resumeItemListStart
        \resumeItem{Cut report time by 40\% using \textbf{Java} \& SQL, for a team that runs forty reports every night across 3 regions}
        \resumeItem{Wrote the \href{https://example.com/guide}{team guide}}
      \resumeItemListEnd
    \resumeSubheading
      {Software Intern}{Jan. 2020 -- May 2020}
      {Example Retail}{Bengaluru, India}
      \resumeItemListStart
        \resumeItem{Tested the checkout page}
      \resumeItemListEnd
  \resumeSubHeadingListEnd
\section{Projects}
    \resumeSubHeadingListStart
      \resumeProjectHeading
          {\textbf{\href{https://github.com/example-ravi/ledger}{Ledger Buddy}} $|$ \emph{Java, Spring Boot}}{June 2021}
          \resumeItemListStart
            \resumeItem{Imports bank statements}
          \resumeItemListEnd
    \resumeSubHeadingListEnd
\section{Technical Skills}
 \begin{itemize}[leftmargin=0.15in, label={}]
    \small{\item{
     \textbf{Languages}{: Java, SQL, C\#} \\
     \textbf{Tools}{: Git, Docker}
    }}
 \end{itemize}
\end{document}`;

export const MODERNCV = String.raw`\documentclass[11pt,a4paper,sans]{moderncv}
\moderncvstyle{classic}
\name{Meera}{Sample}
\title{Data Analyst}
\address{12 Sample Road}{Kochi}{India}
\phone[mobile]{+91~55502~00000}
\email{meera@example.com}
\social[linkedin]{example-meera}
\begin{document}
\makecvtitle
\section{Experience}
\cventry{2021--Present}{Data Analyst}{Example Retail}{Kochi}{}{Weekly reports:\begin{itemize}\item Built sales dashboards\item Trained 12 people\end{itemize}}
\section{Education}
\cventry{2017--2020}{B.Sc in Statistics}{Example University}{Kochi}{\textit{8.1 CGPA}}{}
\section{Skills}
\cvitem{Tools}{Excel, Power BI}
\cvitem{Languages}{Python, SQL}
\end{document}`;

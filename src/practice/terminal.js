export function createTerminal(hostname,specification,api) {
  const suffix = {user:'>',privileged:'#',config:'(config)#'};
  const commands = [];
  const log = ['Type ? for available commands.'];
  let mode = 'user';
  let cursor = 0;
  const prompt = () => hostname + suffix[mode];

  function interpret(command) {
    if (command==='?' || command==='help') {
      if (mode==='config') return 'ip route <prefix> <mask> <next hop>\nno ip route <prefix> <mask> <next hop>\ndo <EXEC command>\nend\nexit';
      return (mode==='user' ? 'enable' : 'configure terminal\nshow running-config') + '\n' + specification.help + '\nexit';
    }
    if (command==='enable' && mode==='user') {
      mode = 'privileged';
      return '';
    }
    if (['configure terminal','conf t','config t'].includes(command) && mode==='privileged') {
      mode = 'config';
      return 'Enter configuration commands, one per line.';
    }
    if ((command==='end' || command==='exit') && mode==='config') {
      mode = 'privileged';
      return '';
    }
    if (command==='exit' && mode==='privileged') {
      mode = 'user';
      return '';
    }
    if (mode==='config' && command.startsWith('do ')) return specification.execute(command.slice(3),'privileged',api);
    return specification.execute(command,mode,api);
  }

  return {
    get prompt() { return prompt(); },
    get text() { return log.join('\n'); },
    submit(value) {
      const line = value.trim();
      if (!line) return;
      commands.push(line);
      cursor = commands.length;
      log.push(prompt() + ' ' + line);
      const command = line.toLowerCase().replace(/\s+/g,' ');
      const output = interpret(command);
      if (output) log.push(output);
    },
    recall(offset) {
      cursor = Math.max(0,Math.min(commands.length,cursor+offset));
      return commands[cursor] ?? '';
    },
  };
}
